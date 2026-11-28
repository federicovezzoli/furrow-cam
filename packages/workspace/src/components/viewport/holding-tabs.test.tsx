// @vitest-environment jsdom
import { modelOutlines, nearestOnLoops } from "@furrow/cam-core";
import { createProjectDocument, type Point } from "@furrow/document";
import { model } from "@furrow/document/fixtures";
import { act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createMemoryHost } from "../../lib/memory-host";
import { useDocumentStoreApi, useWorkspaceStoreApi } from "../../providers/workspace-stores";
import type { DocumentStore } from "../../stores/document-store";
import type { WorkspaceStore } from "../../stores/workspace-store";
import { renderWorkspace } from "../../test-render";
import { HoldingTabs } from "./tabs";

// The catcher is a three.js plane: here its handlers are called directly, with the ray standing for the point.
const catcher = vi.hoisted(() => ({
  props: null as Record<string, (event: unknown) => void> | null,
}));
vi.mock("./stock-top", () => ({
  onStockTop: (ray: { point: Point }) => ray.point,
  useStockTopHover: () => ({}),
  StockTopCatcher: (props: Record<string, (event: unknown) => void>) => {
    catcher.props = props;
    return null;
  },
}));
// No canvas: the markers render nothing, and nothing runs per frame.
vi.mock("@react-three/fiber", () => ({ useFrame: () => {} }));
vi.mock("@react-three/drei", () => ({ Edges: () => null }));
vi.mock("./lines", () => ({ Lines: () => null, DashedLines: () => null }));

type Seen = { document: DocumentStore | null; workspace: WorkspaceStore | null };

function Probe({ seen }: { seen: Seen }) {
  seen.document = useDocumentStoreApi();
  seen.workspace = useWorkspaceStoreApi();
  return null;
}

/** A model with holding tabs turned on but none placed, their editing on. */
function render() {
  catcher.props = null;
  const base = createProjectDocument();
  const document = {
    ...base,
    models: [model],
    stock: {
      ...base.stock,
      tabs: { width: 6, thickness: 2, fullHeight: false, positions: [] },
    },
  };
  const seen: Seen = { document: null, workspace: null };
  renderWorkspace(
    <>
      <HoldingTabs color="#f00" previews={new Map()} />
      <Probe seen={seen} />
    </>,
    createMemoryHost({ document }),
  );
  const workspace = seen.workspace as WorkspaceStore;
  const positions = () =>
    (seen.document as DocumentStore).getState().document.stock.tabs?.positions;
  return { positions, workspace };
}

// At zoom 1, a pixel is a millimetre: clicks within 10 mm of an outline add a tab.
const click = (point: Point, delta = 0) =>
  act(() => catcher.props?.onClick?.({ delta, ray: { point }, camera: { zoom: 1 } }));

describe("HoldingTabs editing (#607)", () => {
  const loops = modelOutlines([model]);
  const [x, y] = (loops[0]?.[0] ?? [0, 0]) as Point;

  it("adds a tab on a click near a model's outline, snapped to it", () => {
    const { positions, workspace } = render();
    expect(catcher.props).toBeNull();
    act(() => workspace.getState().setEditing("holdingTabs"));
    const near = nearestOnLoops(loops, [x - 5, y - 5]);
    expect(near?.distance).toBeLessThan(10);
    click([x - 5, y - 5]);
    expect(positions()).toEqual([near?.point]);
  });

  it("adds nothing on a click far from the outlines or at the end of a drag", () => {
    const { positions, workspace } = render();
    act(() => workspace.getState().setEditing("holdingTabs"));
    expect(nearestOnLoops(loops, [x - 50, y - 50])?.distance).toBeGreaterThan(10);
    click([x - 50, y - 50]);
    click([x - 5, y - 5], 10);
    expect(positions()).toEqual([]);
  });
});
