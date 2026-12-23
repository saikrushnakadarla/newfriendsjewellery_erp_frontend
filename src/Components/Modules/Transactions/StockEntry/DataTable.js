import React, { useState, useMemo } from "react";
import {
  useTable,
  usePagination,
  useGlobalFilter,
  useSortBy,
  useExpanded,
} from "react-table";
import "bootstrap/dist/css/bootstrap.min.css";

/* ---------------- PAGE SIZE OPTIONS ---------------- */

const PAGE_SIZES = [5, 10, 20, 50, 100, 200, 300, 400, 500];
const SHOW_ALL = 1000000; // used for "More than 500" (shows every record)

/* ---------------- DATE HELPERS (local time, no UTC shift) ---------------- */

const MIN_DATE = "2000-01-01";
const MAX_DATE = "2100-12-31";

const pad = (n) => String(n).padStart(2, "0");

const toInputDate = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Any date value (plain "YYYY-MM-DD", ISO string, Date) -> local "YYYY-MM-DD"
const toLocalYMD = (value) => {
  if (!value) return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  const d = new Date(value);
  if (isNaN(d.getTime())) return null;
  return toInputDate(d);
};

// Block keyboard typing (Tab still works for navigation)
const blockTyping = (e) => {
  if (e.key !== "Tab") e.preventDefault();
};

// Open the calendar popup when the field is clicked / focused
const openPicker = (e) => {
  try {
    if (typeof e.target.showPicker === "function") e.target.showPicker();
  } catch (err) {
    // showPicker can throw if already open; safe to ignore
  }
};

/* ---------------- GLOBAL FILTER ---------------- */

function GlobalFilter({
  globalFilter,
  setGlobalFilter,
  handleDateFilter,
  resetFilters,
  summary,
}) {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [isFiltered, setIsFiltered] = useState(false);

  // Only accept valid picker values; keep From <= To
  const handleChange = (name) => (e) => {
    const { value } = e.target;

    // Empty is allowed (picker "Clear"); out-of-range values are ignored
    if (value && (value < MIN_DATE || value > MAX_DATE)) return;

    let nextFrom = name === "from" ? value : fromDate;
    let nextTo = name === "to" ? value : toDate;

    if (nextFrom && nextTo && nextFrom > nextTo) {
      if (name === "from") nextTo = nextFrom;
      else nextFrom = nextTo;
    }

    setFromDate(nextFrom);
    setToDate(nextTo);
  };

  const applyDateFilter = () => {
    if (!fromDate && !toDate) return;
    handleDateFilter(fromDate, toDate);
    setIsFiltered(true);
  };

  const clearDateFilter = () => {
    setFromDate("");
    setToDate("");
    setIsFiltered(false);
    resetFilters();
  };

  const pickerProps = {
    type: "date",
    onKeyDown: blockTyping,
    onPaste: (e) => e.preventDefault(),
    onDrop: (e) => e.preventDefault(),
    onClick: openPicker,
    onFocus: openPicker,
    className: "form-control form-control-sm",
    style: { cursor: "pointer" },
  };

  return (
    <div className="dataTable_search mb-3">
      <div className="row g-2 align-items-end">
        <div className="col-md-auto position-relative">
          <input
            value={globalFilter || ""}
            onChange={(e) => setGlobalFilter(e.target.value)}
            className="form-control"
            placeholder="Search..."
          />

          {globalFilter && (
            <button
              className="btn btn-sm btn-light position-absolute end-0 top-50 translate-middle-y border-0"
              onClick={() => setGlobalFilter("")}
              style={{ color: "#999" }}
              title="Clear search"
            >
              ✖
            </button>
          )}
        </div>

        <div className="col-md-auto">
          <input
            {...pickerProps}
            value={fromDate}
            onChange={handleChange("from")}
            min={MIN_DATE}
            max={toDate || MAX_DATE}
            title="From date"
          />
        </div>

        <div className="col-md-auto">
          <input
            {...pickerProps}
            value={toDate}
            onChange={handleChange("to")}
            min={fromDate || MIN_DATE}
            max={MAX_DATE}
            title="To date"
          />
        </div>

        <div className="col-md-auto d-flex gap-1">
          <button
            onClick={applyDateFilter}
            className="btn btn-primary btn-sm"
            disabled={!fromDate && !toDate}
          >
            OK
          </button>

          {(fromDate || toDate || isFiltered) && (
            <button
              onClick={clearDateFilter}
              className="btn btn-outline-danger btn-sm"
              title="Clear dates"
            >
              ❌
            </button>
          )}
        </div>

        {/* TOTALS OF ALL SEARCHED RECORDS (all pages) */}
        <div className="col-md-auto d-flex flex-wrap gap-3 align-items-center py-1">
          <span>
            Total Qty: <b>{summary.qty}</b>
          </span>
          <span>
            Total Gross Wt: <b>{summary.gross.toFixed(3)}</b>
          </span>
          <span>
            Total Net Wt: <b>{summary.net.toFixed(3)}</b>
          </span>
        </div>
      </div>
    </div>
  );
}

/* ---------------- DATATABLE ---------------- */

export default function DataTable({
  columns,
  data,
  initialSearchValue,
  renderRowSubComponent,
  expandAll = false,
}) {
  // Applied date range (kept in state so it survives data refreshes)
  const [dateRange, setDateRange] = useState({ from: "", to: "" });

  const handleDateFilter = (from, to) => setDateRange({ from, to });
  const resetFilters = () => setDateRange({ from: "", to: "" });

  const filteredData = useMemo(() => {
    const { from, to } = dateRange;
    if (!from && !to) return data;

    return data.filter((item) => {
      const ymd = toLocalYMD(item.date);
      if (!ymd) return false;
      return (!from || ymd >= from) && (!to || ymd <= to);
    });
  }, [data, dateRange]);

  const filterAllColumns = (rows, id, filterValue) => {
    if (!filterValue) return rows;
    const val = filterValue.toLowerCase();
    return rows.filter((row) =>
      Object.values(row.original).some(
        (v) => v && v.toString().toLowerCase().includes(val),
      ),
    );
  };

  const {
    getTableProps,
    getTableBodyProps,
    headerGroups,
    rows,
    page,
    prepareRow,
    pageOptions,
    canPreviousPage,
    canNextPage,
    nextPage,
    previousPage,
    setPageSize,
    setGlobalFilter,
    state: { pageIndex, pageSize, globalFilter },
  } = useTable(
    {
      columns,
      data: filteredData,
      initialState: {
        globalFilter: initialSearchValue,
      },
      globalFilter: filterAllColumns,
    },
    useGlobalFilter,
    useSortBy,
    useExpanded,
    usePagination,
  );

  /* ⭐ TOTAL CALCULATION (CURRENT PAGE ONLY) */
  const totals = useMemo(() => {
    return page.reduce(
      (acc, row) => {
        acc.gross += Number(row.original.Gross_Weight || 0);
        acc.net += Number(row.original.TotalWeight_AW || 0);
        return acc;
      },
      { gross: 0, net: 0 },
    );
  }, [page]);

  /* SUMMARY (ALL SEARCH + DATE FILTERED RECORDS) */
  const summary = useMemo(() => {
    return rows.reduce(
      (acc, row) => {
        acc.qty += 1;
        acc.gross += Number(row.original.Gross_Weight || 0);
        acc.net += Number(row.original.TotalWeight_AW || 0);
        return acc;
      },
      { qty: 0, gross: 0, net: 0 },
    );
  }, [rows]);

  return (
    <div className="container-fluid">
      <GlobalFilter
        globalFilter={globalFilter}
        setGlobalFilter={setGlobalFilter}
        handleDateFilter={handleDateFilter}
        resetFilters={resetFilters}
        summary={summary}
      />

      <div className="table-responsive">
        <table {...getTableProps()} className="table table-striped">
          <thead>
            {headerGroups.map((headerGroup) => (
              <tr {...headerGroup.getHeaderGroupProps()}>
                {headerGroup.headers.map((column) => (
                  <th
                    {...column.getHeaderProps(column.getSortByToggleProps())}
                    className="dataTable_headerCell"
                  >
                    {column.render("Header")}
                    {column.isSorted
                      ? column.isSortedDesc
                        ? " 🔽"
                        : " 🔼"
                      : ""}
                  </th>
                ))}
              </tr>
            ))}
          </thead>

          <tbody {...getTableBodyProps()} className="dataTable_body">
            {page.map((row) => {
              prepareRow(row);
              return (
                <tr {...row.getRowProps()} className="dataTable_row">
                  {row.cells.map((cell) => (
                    <td {...cell.getCellProps()} className="dataTable_cell">
                      {cell.render("Cell")}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>

          {/* ⭐ TOTAL ROW */}
          <tfoot className="dataTable_cell">
            <tr className="fw-bold">
              <td colSpan={6} className="text-end">
                TOTAL
              </td>
              <td>{totals.gross.toFixed(3)}</td>
              <td>{totals.net.toFixed(3)}</td>
              <td colSpan={Math.max(0, columns.length - 8)}></td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* PAGINATION */}
      <div className="d-flex justify-content-between align-items-center mt-3">
        <div>
          Page <b>{pageIndex + 1}</b> of <b>{pageOptions.length}</b>
        </div>

        <div>
          <button
            className="btn btn-sm btn-primary me-2"
            onClick={previousPage}
            disabled={!canPreviousPage}
          >
            Prev
          </button>
          <button
            className="btn btn-sm btn-primary"
            onClick={nextPage}
            disabled={!canNextPage}
          >
            Next
          </button>
        </div>

        <select
          className="form-select form-select-sm"
          value={pageSize}
          onChange={(e) => setPageSize(Number(e.target.value))}
          style={{ width: 150 }}
        >
          {PAGE_SIZES.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
          <option value={SHOW_ALL}>More than 500</option>
        </select>
      </div>
    </div>
  );
}