import type { Heightmap } from "@furrow/cam-core";
import type { FlipAxis, Model } from "@furrow/document";
import type { Translatable } from "@furrow/ui/lib/i18n";
import type { MeshRequest, MeshResponse } from "../lib/mesh-worker-protocol";

/**
 * A model as seen from above, or from below on a two-sided project's bottom
 * side, to draw it as it will be cut, or why it can't be shown.
 */
export type ModelPreview =
  | { heightmap: Heightmap | null; error?: never }
  | { error: Translatable; heightmap?: never };

type PreviewRequest = Omit<Extract<MeshRequest, { kind: "preview" }>, "id">;

/**
 * Previews depend on the mesh, its rotation and, seen from below, the flip
 * axis only: scaling and moving a model scales and moves its preview,
 * without drawing it again.
 */
export function previewKey(
  { sha256, placement }: Pick<Model, "sha256" | "placement">,
  flip: FlipAxis | null = null,
) {
  return `${sha256}:${placement.rotation.join(",")}${flip ? `:${flip}` : ""}`;
}

/** Delays before asking again for a preview that failed for a passing reason. */
export const RETRY_DELAYS_MS = [2_000, 8_000, 30_000];

/**
 * Keeps the previews of the document's models (PRD-0005 S3), drawn by the
 * mesh worker: `update` with the models, and a two-sided project's flip axis
 * for the previews from below as well, asks for the previews they lack and
 * forgets those no model needs any more; `receive` files the worker's
 * responses and `onChange` gets the previews by `previewKey` after each
 * change. When the worker doesn't hold a mesh, `loadBytes` fetches its file
 * (cached or downloaded), which is sent with the request again. `fail` gives
 * up on every request at the worker, e.g. when it crashed.
 *
 * A preview that failed for a passing reason (the worker stopped, the file
 * couldn't be downloaded) is asked for again on the next `update` or after
 * the next of `RETRY_DELAYS_MS`, whichever comes first, as many times as
 * there are delays: a mesh that crashes the worker mustn't restart it on
 * every edit. One the worker refused (a broken file) isn't asked for again.
 * `stop` cancels the retries waiting.
 */
export function scheduleModelPreviews({
  post,
  loadBytes,
  onChange,
}: {
  post: (request: MeshRequest) => void;
  loadBytes: (sha256: string) => Promise<ArrayBuffer>;
  onChange: (previews: ReadonlyMap<string, ModelPreview>) => void;
}) {
  let previews = new Map<string, ModelPreview>();
  /** The current models, and the flip they are seen through, by the key of the preview they need. */
  let wanted = new Map<string, { model: Model; flip: FlipAxis | null }>();
  /** Keys asked for and not answered yet. */
  const requested = new Set<string>();
  const pending = new Map<number, { key: string; request: PreviewRequest }>();
  /** Keys whose preview failed for a passing reason, with the retries made since. */
  const retryable = new Map<string, number>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  let nextId = 1;

  function send(key: string, request: PreviewRequest) {
    const id = nextId++;
    pending.set(id, { key, request });
    post({ ...request, id });
  }

  function cancelRetry(key: string) {
    clearTimeout(timers.get(key));
    timers.delete(key);
  }

  /** Asks for the preview `key`, unless it is filed for good or already asked for. */
  function request(key: string) {
    const view = wanted.get(key);
    if (!view || requested.has(key)) return;
    if (previews.has(key)) {
      const retries = retryable.get(key);
      if (retries === undefined || retries >= RETRY_DELAYS_MS.length) return;
      retryable.set(key, retries + 1);
    }
    cancelRetry(key);
    requested.add(key);
    const { sha256, bounds, placement } = view.model;
    const { flip } = view;
    send(key, {
      kind: "preview",
      sha256,
      bounds,
      rotation: placement.rotation,
      ...(flip && { flip }),
    });
  }

  /** Files `preview`; `passing` errors are kept on screen until asked for again. */
  function settle(key: string, preview: ModelPreview, passing = false) {
    requested.delete(key);
    if (!wanted.has(key)) return;
    if (passing) {
      const retries = retryable.get(key) ?? 0;
      retryable.set(key, retries);
      const delay = RETRY_DELAYS_MS[retries];
      if (delay !== undefined) {
        timers.set(
          key,
          setTimeout(() => {
            timers.delete(key);
            request(key);
          }, delay),
        );
      }
    } else {
      retryable.delete(key);
    }
    previews = new Map(previews).set(key, preview);
    onChange(previews);
  }

  return {
    update(models: readonly Model[], flip: FlipAxis | null = null) {
      const flips = flip ? [null, flip] : [null];
      // Every preview from above first: the worker answers in order, and the top side shows first.
      wanted = new Map(
        flips.flatMap((side) =>
          models.map((model) => [previewKey(model, side), { model, flip: side }] as const),
        ),
      );
      for (const key of [...retryable.keys()]) {
        if (!wanted.has(key)) {
          retryable.delete(key);
          cancelRetry(key);
        }
      }
      if ([...previews.keys()].some((key) => !wanted.has(key))) {
        previews = new Map([...previews].filter(([key]) => wanted.has(key)));
        onChange(previews);
      }
      for (const key of wanted.keys()) request(key);
    },

    async receive(response: MeshResponse) {
      const entry = pending.get(response.id);
      if (!entry) return;
      pending.delete(response.id);
      const { key, request } = entry;
      if (response.kind === "missing") {
        if (request.bytes) {
          settle(key, { error: { code: "workspace.modelUnreadable" } });
          return;
        }
        try {
          send(key, { ...request, bytes: await loadBytes(request.sha256) });
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          settle(key, { error: message }, true);
        }
        return;
      }
      if (response.kind === "preview") settle(key, { heightmap: response.heightmap });
      else if (response.kind === "failed") settle(key, { error: response.error });
    },

    fail(error: string) {
      const keys = [...pending.values()].map(({ key }) => key);
      pending.clear();
      for (const key of keys) settle(key, { error }, true);
    },

    stop() {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    },
  };
}
