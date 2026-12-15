import { useState, type KeyboardEvent, type MouseEvent } from "react";
import type { RowSelection } from "~/ui/hooks/use-row-selection";

export interface GridCell {
  row: number;
  col: number;
}

export const GRID_SELECT_COL = 0;

export const useGridNavigation = <T>({
  id,
  rowCount,
  lastCol,
  initial,
  selection,
  onActivate,
}: {
  id: string;
  rowCount: number;
  lastCol: number;
  initial: GridCell;
  selection: RowSelection<T>;
  onActivate: (cell: GridCell) => void;
}) => {
  const [active, setActive] = useState<GridCell>(initial);

  const lastRow = rowCount - 1;

  const cellId = ({ row, col }: GridCell): string => `${id}-cell-${row}-${col}`;

  const isActive = ({ row, col }: GridCell) => active.row === row && active.col === col;

  const focusCell = (cell: GridCell) => {
    setActive(cell);
    document.getElementById(cellId(cell))?.focus();
  };

  const activate = (cell: GridCell) => {
    if (cell.col === GRID_SELECT_COL) {
      selection.toggle(cell.row);
      return;
    }

    onActivate(cell);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const { row, col } = active;

    const move = (cell: GridCell) => {
      event.preventDefault();
      focusCell(cell);
    };

    switch (event.key) {
      case "ArrowRight":
        return move({ row, col: Math.min(col + 1, lastCol) });
      case "ArrowLeft":
        return move({ row, col: Math.max(col - 1, GRID_SELECT_COL) });
      case "ArrowDown":
      case "ArrowUp": {
        const nextRow =
          event.key === "ArrowDown" ? Math.min(row + 1, lastRow) : Math.max(row - 1, 0);
        if (event.shiftKey) {
          selection.selectRange(nextRow);
        } else {
          selection.moveAnchor(nextRow);
        }
        return move({ row: nextRow, col });
      }
      case "Home":
        return move({ row: event.ctrlKey || event.metaKey ? 0 : row, col: GRID_SELECT_COL });
      case "End":
        return move({ row: event.ctrlKey || event.metaKey ? lastRow : row, col: lastCol });
      case "Tab": {
        const next = event.shiftKey
          ? col > GRID_SELECT_COL
            ? { row, col: col - 1 }
            : row > 0
              ? { row: row - 1, col: lastCol }
              : undefined
          : col < lastCol
            ? { row, col: col + 1 }
            : row < lastRow
              ? { row: row + 1, col: GRID_SELECT_COL }
              : undefined;
        if (next !== undefined) {
          move(next);
        }
        return;
      }
      case " ":
      case "Enter":
        event.preventDefault();
        return activate({ row, col });
      case "Escape":
        event.preventDefault();
        return selection.clear();
      case "a":
        if (event.metaKey || event.ctrlKey) {
          event.preventDefault();
          selection.selectAll();
        }
        return;
    }
  };

  const focusProps = (cell: GridCell) => ({
    id: cellId(cell),
    tabIndex: isActive(cell) ? 0 : -1,
    onFocus: () => setActive(cell),
  });

  const cellProps = (cell: GridCell) => ({
    ...focusProps(cell),
    onClick: (event: MouseEvent) => {
      if (event.shiftKey && cell.col === GRID_SELECT_COL) {
        selection.selectRange(cell.row);
        focusCell(cell);
        return;
      }
      focusCell(cell);
      activate(cell);
    },
    role: "gridcell",
    "data-active": isActive(cell),
    className:
      "cursor-pointer text-center outline-none select-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
  });

  return { onKeyDown, cellProps, focusProps };
};
