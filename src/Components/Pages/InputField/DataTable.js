import React, { useEffect, useState, useMemo } from 'react';
import { useTable, usePagination, useGlobalFilter, useSortBy, useExpanded } from 'react-table';
import 'bootstrap/dist/css/bootstrap.min.css';
import { FaChevronDown, FaChevronUp } from 'react-icons/fa';

/* ---------------- DATE HELPERS (local time, no UTC shift) ---------------- */

const MIN_DATE = '2000-01-01';
const MAX_DATE = '2100-12-31';

const pad = (n) => String(n).padStart(2, '0');

const toInputDate = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// "YYYY-MM-DD" or ISO string -> local "YYYY-MM-DD" (null if not a date string)
const toLocalYMD = (value) => {
  if (typeof value !== 'string') return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  if (/^\d{4}-\d{2}-\d{2}[T ]/.test(value)) {
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : toInputDate(d);
  }
  return null;
};

// Block keyboard typing (Tab still works for navigation)
const blockTyping = (e) => {
  if (e.key !== 'Tab') e.preventDefault();
};

// Open the calendar popup when the field is clicked / focused
const openPicker = (e) => {
  try {
    if (typeof e.target.showPicker === 'function') e.target.showPicker();
  } catch (err) {
    // showPicker can throw if already open; safe to ignore
  }
};

/* ---------------- GLOBAL FILTER ---------------- */

function GlobalFilter({ globalFilter, setGlobalFilter, handleDateFilter, resetFilters }) {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [isFiltered, setIsFiltered] = useState(false);

  // Only accept valid picker values; keep From <= To
  const handleChange = (name) => (e) => {
    const { value } = e.target;

    // Empty is allowed (picker "Clear"); out-of-range values are ignored
    if (value && (value < MIN_DATE || value > MAX_DATE)) return;

    let nextFrom = name === 'from' ? value : fromDate;
    let nextTo = name === 'to' ? value : toDate;

    if (nextFrom && nextTo && nextFrom > nextTo) {
      if (name === 'from') nextTo = nextFrom;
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
    setFromDate('');
    setToDate('');
    setIsFiltered(false);
    resetFilters();
  };

  const pickerProps = {
    type: 'date',
    onKeyDown: blockTyping,
    onPaste: (e) => e.preventDefault(),
    onDrop: (e) => e.preventDefault(),
    onClick: openPicker,
    onFocus: openPicker,
    className: 'form-control form-control-sm',
    style: { minWidth: '120px', cursor: 'pointer' },
  };

  return (
    <div className="dataTable_search mb-3">
      {/* Search and Date Filters Row */}
      <div className="row g-2 align-items-end">
        {/* Search Input */}
        <div className="col-12 col-md-auto">
          <div className="position-relative" style={{ maxWidth: '200px' }}>
            <input
              value={globalFilter || ''}
              onChange={(e) => setGlobalFilter(e.target.value)}
              className="form-control pe-4"
              placeholder="Search..."
            />
            {globalFilter && (
              <button
                className="btn btn-sm btn-light position-absolute end-0 top-50 translate-middle-y border-0"
                onClick={() => setGlobalFilter('')}
                style={{ color: '#999' }}
                title="Clear search"
              >
                ✖
              </button>
            )}
          </div>
        </div>

        {/* Date Filters - Stack on mobile, inline on desktop */}
        <div className="col-12 col-md-auto">
          <div className="row g-2">
            <div className="col-6 col-md-auto">
              <label className="form-label small mb-1 d-md-none">From Date</label>
              <input
                {...pickerProps}
                value={fromDate}
                onChange={handleChange('from')}
                min={MIN_DATE}
                max={toDate || MAX_DATE}
                title="From date"
              />
            </div>
            <div className="col-6 col-md-auto">
              <label className="form-label small mb-1 d-md-none">To Date</label>
              <input
                {...pickerProps}
                value={toDate}
                onChange={handleChange('to')}
                min={fromDate || MIN_DATE}
                max={MAX_DATE}
                title="To date"
              />
            </div>
          </div>
        </div>

        {/* Filter Buttons */}
        <div className="col-12 col-md-auto d-flex gap-1">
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
              title="Clear date filters"
            >
              ❌
            </button>
          )}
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
  expandAll = false
}) {
  const [expandedRows, setExpandedRows] = useState({});

  // Applied date range (kept in state so it survives data refreshes)
  const [dateRange, setDateRange] = useState({ from: '', to: '' });

  const handleDateFilter = (from, to) => setDateRange({ from, to });
  const resetFilters = () => setDateRange({ from: '', to: '' });

  const filteredData = useMemo(() => {
    const { from, to } = dateRange;
    if (!from && !to) return data;

    return data.filter((item) =>
      // Match if any date field in the row falls inside the range
      Object.values(item).some((value) => {
        const ymd = toLocalYMD(value);
        if (!ymd) return false;
        return (!from || ymd >= from) && (!to || ymd <= to);
      })
    );
  }, [data, dateRange]);

  // Expand all rows when expandAll is true (also when filtered data changes)
  useEffect(() => {
    if (expandAll && filteredData.length > 0) {
      const initialExpanded = {};
      filteredData.forEach((_, index) => {
        initialExpanded[index] = true;
      });
      setExpandedRows(initialExpanded);
    }
  }, [filteredData, expandAll]);

  const filterAllColumns = (rows, id, filterValue) => {
    if (!filterValue) return rows;
    const lowercasedFilter = filterValue.toLowerCase();

    return rows.filter((row) => {
      return Object.values(row.original).some(
        (value) =>
          value &&
          value.toString().toLowerCase().includes(lowercasedFilter)
      );
    });
  };

  const {
    getTableProps,
    getTableBodyProps,
    headerGroups,
    page,
    prepareRow,
    canPreviousPage,
    canNextPage,
    pageOptions,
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
        pageIndex: 0,
        globalFilter: initialSearchValue,
        expanded: expandedRows
      },
      globalFilter: filterAllColumns,
      autoResetExpanded: false,
    },
    useGlobalFilter,
    useSortBy,
    useExpanded,
    usePagination
  );

  // Set the global filter to the initial value when the component mounts
  useEffect(() => {
    if (initialSearchValue) {
      setGlobalFilter(initialSearchValue);
    }
  }, [initialSearchValue, setGlobalFilter]);

  const toggleRowExpanded = (rowIndex) => {
    setExpandedRows(prev => ({
      ...prev,
      [rowIndex]: !prev[rowIndex]
    }));
  };

  return (
    <div className="dataTable_wrapper container-fluid">
      {/* Global Search Filter with Date Filter */}
      <GlobalFilter
        globalFilter={globalFilter}
        setGlobalFilter={setGlobalFilter}
        handleDateFilter={handleDateFilter}
        resetFilters={resetFilters}
      />

      {/* Table */}
      <div className="table-responsive">
        <table {...getTableProps()} className="table table-striped">
          <thead>
            {headerGroups.map((headerGroup) => (
              <tr {...headerGroup.getHeaderGroupProps()} className="dataTable_headerRow">
                {renderRowSubComponent && <th className="dataTable_headerCell"></th>}
                {headerGroup.headers.map((column) => (
                  <th
                    {...column.getHeaderProps(column.getSortByToggleProps())}
                    className="dataTable_headerCell"
                  >
                    {column.render('Header')}
                    <span>
                      {column.isSorted ? (column.isSortedDesc ? ' 🔽' : ' 🔼') : ''}
                    </span>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody {...getTableBodyProps()} className="dataTable_body">
            {page.map((row, rowIndex) => {
              prepareRow(row);
              const isExpanded = expandedRows[rowIndex];

              return (
                <React.Fragment key={row.id}>
                  <tr {...row.getRowProps()} className="dataTable_row">
                    {renderRowSubComponent && (
                      <td className="dataTable_cell">
                        <button
                          className="btn btn-sm btn-outline-primary"
                          onClick={() => toggleRowExpanded(rowIndex)}
                          style={{
                            padding: '2px 6px',
                            fontSize: '0.75rem'
                          }}
                        >
                          {isExpanded ? <FaChevronUp /> : <FaChevronDown />}
                        </button>
                      </td>
                    )}
                    {row.cells.map((cell) => (
                      <td {...cell.getCellProps()} className="dataTable_cell">
                        {cell.render('Cell')}
                      </td>
                    ))}
                  </tr>
                  {renderRowSubComponent && isExpanded && (
                    <tr>
                      <td colSpan={columns.length + 1} className="p-0">
                        {renderRowSubComponent({ row })}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Improved Responsive Pagination */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-center gap-3 mt-3">
        {/* Page Info */}
        <div className="text-center text-md-start">
          Page <strong>{pageIndex + 1}</strong> of <strong>{pageOptions.length}</strong>
        </div>

        {/* Pagination Buttons */}
        <div className="d-flex gap-2">
          <button
            className="btn btn-primary btn-sm"
            onClick={() => previousPage()}
            disabled={!canPreviousPage}
          >
            Prev
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => nextPage()}
            disabled={!canNextPage}
          >
            Next
          </button>
        </div>

        {/* Page Size Selector */}
        <div className="d-flex align-items-center gap-2">
          <span className="d-none d-sm-inline">Show:</span>
          <select
            className="form-select form-select-sm"
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            style={{ width: 'auto' }}
          >
            {[5, 10, 20].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}