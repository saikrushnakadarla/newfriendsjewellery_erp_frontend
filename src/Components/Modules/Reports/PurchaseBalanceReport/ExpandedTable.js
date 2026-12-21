import React, { useState, useMemo } from 'react';
import { useTable, usePagination, useGlobalFilter, useSortBy, useExpanded } from 'react-table';
import 'bootstrap/dist/css/bootstrap.min.css';

/* ---------------- DATE HELPERS (local time, no UTC shift) ---------------- */

const MIN_DATE = '2000-01-01';
const MAX_DATE = '2100-12-31';

const pad = (n) => String(n).padStart(2, '0');

const toInputDate = (d) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// "YYYY-MM-DD", ISO string or Date -> local "YYYY-MM-DD" (null if invalid)
const toLocalYMD = (value) => {
    if (!value) return null;
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : toInputDate(d);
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
        className: 'form-control',
        style: { maxWidth: '150px', cursor: 'pointer' },
    };

    return (
        <div className="dataTable_search mb-3 d-flex align-items-center gap-2">
            <input
                value={globalFilter || ''}
                onChange={(e) => setGlobalFilter(e.target.value)}
                className="form-control"
                placeholder="Search..."
                style={{ maxWidth: '200px' }}
            />
            <input
                {...pickerProps}
                value={fromDate}
                onChange={handleChange('from')}
                min={MIN_DATE}
                max={toDate || MAX_DATE}
                title="From date"
            />
            <input
                {...pickerProps}
                value={toDate}
                onChange={handleChange('to')}
                min={fromDate || MIN_DATE}
                max={MAX_DATE}
                title="To date"
            />
            <button
                onClick={applyDateFilter}
                className="btn btn-primary"
                disabled={!fromDate && !toDate}
            >
                OK
            </button>
            {(fromDate || toDate || isFiltered) && (
                <button
                    onClick={clearDateFilter}
                    className="btn btn-outline-danger"
                    title="Clear date filters"
                >
                    ❌
                </button>
            )}
        </div>
    );
}

/* ---------------- DATATABLE ---------------- */

export default function DataTable({ columns, data, renderRowSubComponent }) {
    // Applied date range (kept in state so it survives data refreshes)
    const [dateRange, setDateRange] = useState({ from: '', to: '' });

    const handleDateFilter = (from, to) => setDateRange({ from, to });
    const resetFilters = () => setDateRange({ from: '', to: '' });

    const filteredData = useMemo(() => {
        const { from, to } = dateRange;
        if (!from && !to) return data;

        return data.filter((item) => {
            const invoices = Array.isArray(item.invoices) ? item.invoices : [];
            // Keep the row if any invoice date falls inside the range
            return invoices.some((inv) => {
                const ymd = toLocalYMD(inv.date);
                if (!ymd) return false;
                return (!from || ymd >= from) && (!to || ymd <= to);
            });
        });
    }, [data, dateRange]);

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
            initialState: { pageIndex: 0 },
        },
        useGlobalFilter,
        useSortBy,
        useExpanded,
        usePagination
    );

    return (
        <div className="dataTable_wrapper container-fluid">
            <GlobalFilter
                globalFilter={globalFilter}
                setGlobalFilter={setGlobalFilter}
                handleDateFilter={handleDateFilter}
                resetFilters={resetFilters}
            />

            <div className="table-responsive">
                <table {...getTableProps()} className="table table-striped" style={{ fontSize: '14px' }}>
                    <thead>
                        {headerGroups.map((headerGroup) => (
                            <tr {...headerGroup.getHeaderGroupProps()} className="dataTable_headerRow">
                                <th></th> {/* Expand arrow column */}
                                {headerGroup.headers.map((column) => (
                                    <th {...column.getHeaderProps(column.getSortByToggleProps())} className="dataTable_headerCell">
                                        {column.render('Header')}
                                        <span>
                                            {column.isSorted ? (column.isSortedDesc ? ' 🔽' : ' 🔼') : ''}
                                        </span>
                                    </th>
                                ))}
                            </tr>
                        ))}
                    </thead>
                    <tbody {...getTableBodyProps()}>
                        {page.map((row) => {
                            prepareRow(row);
                            return (
                                <React.Fragment key={row.id}>
                                    <tr {...row.getRowProps()}>
                                        <td
                                            {...row.getToggleRowExpandedProps()}
                                            style={{ cursor: 'pointer', textAlign: 'center' }}
                                        >
                                            {row.isExpanded ? '🔽' : '▶️'}
                                        </td>
                                        {row.cells.map((cell) => (
                                            <td {...cell.getCellProps()}>
                                                {cell.render('Cell')}
                                            </td>
                                        ))}
                                    </tr>
                                    {row.isExpanded && renderRowSubComponent && (
                                        <tr>
                                            <td colSpan={columns.length + 1}>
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

            <div className="d-flex align-items-center justify-content-between mt-3">
                <div className="dataTable_pageInfo">
                    Page{' '}
                    <strong>
                        {pageIndex + 1} of {pageOptions.length}
                    </strong>
                </div>
                <div className="pagebuttons">
                    <button
                        className="btn btn-primary me-2 btn1"
                        onClick={() => previousPage()}
                        disabled={!canPreviousPage}
                    >
                        Prev
                    </button>
                    <button
                        className="btn btn-primary btn1"
                        onClick={() => nextPage()}
                        disabled={!canNextPage}
                    >
                        Next
                    </button>
                </div>
                <div>
                    <select
                        className="form-select form-select-sm"
                        value={pageSize}
                        onChange={(e) => setPageSize(Number(e.target.value))}
                    >
                        {[5, 10, 20].map((size) => (
                            <option key={size} value={size}>
                                Show {size}
                            </option>
                        ))}
                    </select>
                </div>
            </div>
        </div>
    );
}