import { useState } from "react";

export interface RowSelection<T> {
  selectedRows: T[];
  size: number;
  allSelected: boolean;
  isSelected: (row: T) => boolean;
  toggle: (index: number) => void;
  selectRange: (index: number) => void;
  moveAnchor: (index: number) => void;
  selectAll: () => void;
  clear: () => void;
}

export const useRowSelection = <T>({
  rows,
  rowId,
}: {
  rows: T[];
  rowId: (row: T) => string;
}): RowSelection<T> => {
  const [selected, setSelected] = useState(() => new Set<string>());
  const [anchor, setAnchor] = useState(0);

  const isSelected = (row: T) => selected.has(rowId(row));

  const toggle = (index: number) => {
    const row = rows[index];
    if (row === undefined) {
      return;
    }

    setSelected((current) => {
      const next = new Set(current);
      const id = rowId(row);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
    setAnchor(index);
  };

  const selectRange = (index: number) => {
    const [start, end] = anchor <= index ? [anchor, index] : [index, anchor];
    setSelected(new Set(rows.slice(start, end + 1).map(rowId)));
  };

  const selectAll = () => setSelected(new Set(rows.map(rowId)));

  const clear = () => setSelected(new Set());

  const selectedRows = rows.filter(isSelected);

  return {
    selectedRows,
    size: selected.size,
    allSelected: rows.length > 0 && selectedRows.length === rows.length,
    isSelected,
    toggle,
    selectRange,
    moveAnchor: setAnchor,
    selectAll,
    clear,
  };
};
