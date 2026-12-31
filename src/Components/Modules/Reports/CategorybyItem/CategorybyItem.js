import React, { useEffect, useMemo, useState } from 'react';
import DataTable from '../SalesBalanceReport/ExpandedTable';
import { FaEye, FaChevronDown, FaChevronRight, FaFileExcel } from 'react-icons/fa';
import { Button, Row, Col, Modal, Table } from 'react-bootstrap';
import axios from 'axios';
import baseURL from '../../../../Url/NodeBaseURL';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import StockTypeSummary from './StockTypeSummary';

const sum = (rows, key) =>
    rows.reduce((total, row) => total + (parseFloat(row[key]) || 0), 0);

const formatDate = (value) =>
    value ? new Date(value).toLocaleDateString('en-GB').replace(/\//g, '-') : 'N/A';

const categoryKey = (name) =>
    (name || '').replace(/\s+/g, '').toUpperCase() || 'UNCATEGORIZED';

const number = (value) => Number(value) || 0;

// A 404 from these APIs means "no records yet", not a failure
const getOrEmpty = (url) =>
    axios.get(url).catch((err) => {
        if (err.response?.status === 404) return { data: [] };
        throw err;
    });

const totalsOf = (rows) => ({
    count: rows.length,
    qty: sum(rows, 'qty'),
    gross: sum(rows, 'gross_weight'),
    stone: sum(rows, 'stone_weight'),
    net: sum(rows, 'weight_bw'),
    wastage: sum(rows, 'wastage_weight'),
    totalAv: sum(rows, 'total_weight_av'),
});

const groupBy = (rows, getKey) =>
    rows.reduce((acc, row) => {
        const name = getKey(row);
        (acc[name] = acc[name] || []).push(row);
        return acc;
    }, {});

/*
 * Build category-wise stock totals.
 *
 * - Gross weight comes from purchase lines, so no tag is needed to show it.
 * - Sold = sold tags + sales made without a tag (normalSold).
 * - Karigar = weight given to karigar for manufacturing.
 * - Available = Gross - Sold - Karigar (calculated in buildReport).
 * - Each opening-tag record is counted individually.
 */
const buildPurchaseTotals = (lines, tags, normalSold = {}, karigar = {}) => {
    const totals = {};

    const getCategory = (row) =>
        (row.category || '').trim() || 'UNCATEGORIZED';

    const ensureCategory = (category) => {
        const key = categoryKey(category);

        if (!totals[key]) {
            totals[key] = {
                name: getCategory({ category }),
                purchaseGross: 0,
                purchaseSold: 0,
                purchaseOther: 0,
                manufacturingGross: 0,
                manufacturingSold: 0,
                manufacturingOther: 0,
                urdPurchaseTagGross: 0,
                urdPurchaseTagAvailable: 0,
                urdPurchaseTagSold: 0,
                urdPurchaseTagOther: 0,
                lineRows: [],
                purchaseRows: [],
                manufacturingRows: [],
                urdPurchaseTagRows: [],
                normalSold: 0,
                karigarQty: 0,
            };
        }

        return totals[key];
    };

    // Purchase invoice lines remain the source for purchase gross weight.
    (lines || []).forEach((line) => {
        const item = ensureCategory(line.category);
        item.purchaseGross += number(line.gross_weight);
        item.normalSold += number(normalSold[line.id]);
        item.karigarQty += number(karigar[line.id]?.total);
        item.lineRows.push(line);
    });

    // Opening tags provide the actual Source and Status-wise stock.
    (tags || []).forEach((entry) => {
        const source = String(entry.Source || '').trim().toLowerCase();
        const status = String(entry.Status || '').trim().toLowerCase();
        const gross = number(entry.Gross_Weight);

        const isPurchase = source === 'purchase';
        const isManufacturing = source === 'manufacturing';
        const isUrdPurchase =
            source === 'urd purchase' || source === 'urdpurchase';

        if (!isPurchase && !isManufacturing && !isUrdPurchase) {
            return;
        }

        const item = ensureCategory(entry.category);

        if (isPurchase) {
            item.purchaseRows.push(entry);

            if (status === 'sold') {
                item.purchaseSold += gross;
            } else if (status !== 'available') {
                item.purchaseOther += gross;
            }
        }

        if (isManufacturing) {
            item.manufacturingRows.push(entry);
            item.manufacturingGross += gross;

            if (status === 'sold') {
                item.manufacturingSold += gross;
            } else if (status !== 'available') {
                item.manufacturingOther += gross;
            }
        }

        if (isUrdPurchase) {
            item.urdPurchaseTagRows.push(entry);
            item.urdPurchaseTagGross += gross;

            if (status === 'available') {
                item.urdPurchaseTagAvailable += gross;
            } else if (status === 'sold') {
                item.urdPurchaseTagSold += gross;
            } else {
                item.urdPurchaseTagOther += gross;
            }
        }
    });

    // Add sales made without a tag
    Object.values(totals).forEach((item) => {
        item.purchaseSold += item.normalSold;
    });

    return totals;
};

// URD purchase totals.
const buildUrdPurchaseTotals = (urdRows) => {
    const totals = {};

    (urdRows || []).forEach((row) => {
        const key = categoryKey(row.category);

        if (!row.category) return;

        const value = parseFloat(row.after_melting_pure_value);

        if (!Number.isFinite(value)) return;

        if (!totals[key]) {
            totals[key] = {
                name: (row.category || '').trim(),
                urdPurchaseGross: 0,
                rows: [],
            };
        }

        totals[key].urdPurchaseGross += value;
        totals[key].rows.push(row);
    });

    return totals;
};

// Build the final category-wise report.
const buildReport = (rows, purchaseTotals, urdPurchaseTotals) => {
    const salesByCategory = groupBy(
        rows,
        (row) => categoryKey(row.category)
    );

    const keys = new Set([
        ...Object.keys(salesByCategory),
        ...Object.keys(purchaseTotals),
        ...Object.keys(urdPurchaseTotals),
    ]);

    return [...keys]
        .map((key) => {
            const categoryRows = salesByCategory[key] || [];

            const purchase = purchaseTotals[key] || {
                name: '',
                purchaseGross: 0,
                purchaseSold: 0,
                purchaseOther: 0,
                manufacturingGross: 0,
                manufacturingSold: 0,
                manufacturingOther: 0,
                urdPurchaseTagGross: 0,
                urdPurchaseTagAvailable: 0,
                urdPurchaseTagSold: 0,
                urdPurchaseTagOther: 0,
                lineRows: [],
                purchaseRows: [],
                manufacturingRows: [],
                urdPurchaseTagRows: [],
                karigarQty: 0,
            };

            const urd = urdPurchaseTotals[key] || {
                name: '',
                urdPurchaseGross: 0,
                rows: [],
            };

            const totalGross =
                purchase.purchaseGross +
                purchase.manufacturingGross +
                urd.urdPurchaseGross;

            const totalSold =
                purchase.purchaseSold +
                purchase.manufacturingSold +
                purchase.urdPurchaseTagSold;

            const totalAvailable = Math.max(
                0,
                totalGross - totalSold - purchase.karigarQty
            );

            const items = Object.entries(
                groupBy(
                    categoryRows,
                    (row) =>
                        (row.product_name || '').trim() || 'UNNAMED ITEM'
                )
            )
                .map(([name, itemRows]) => ({
                    name,
                    rows: itemRows,
                    ...totalsOf(itemRows),
                }))
                .sort((a, b) => b.qty - a.qty);

            return {
                category:
                    purchase.name ||
                    urd.name ||
                    (categoryRows[0]?.category || '').trim() ||
                    'UNCATEGORIZED',

                ...totalsOf(categoryRows),

                purchaseGross: totalGross,
                purchaseOnlyGross: purchase.purchaseGross,
                manufacturingGross: purchase.manufacturingGross,
                urdPurchaseGross: urd.urdPurchaseGross,

                purchaseAvailable: Math.max(
                    0,
                    purchase.purchaseGross - purchase.purchaseSold - purchase.karigarQty
                ),
                purchaseSold: purchase.purchaseSold,
                purchaseOther: purchase.purchaseOther,
                karigarQty: purchase.karigarQty,

                manufacturingAvailable: Math.max(0, purchase.manufacturingGross - purchase.manufacturingSold),
                manufacturingSold: purchase.manufacturingSold,
                manufacturingOther: purchase.manufacturingOther,

                urdPurchaseTagGross: purchase.urdPurchaseTagGross,
                urdPurchaseTagAvailable: purchase.urdPurchaseTagAvailable,
                urdPurchaseTagSold: purchase.urdPurchaseTagSold,
                urdPurchaseTagOther: purchase.urdPurchaseTagOther,

                soldWt: totalSold,
                availableWt: totalAvailable,

                purchaseLines: purchase.lineRows,
                purchaseRows: purchase.purchaseRows,
                manufacturingRows: purchase.manufacturingRows,
                urdRows: urd.rows,
                urdPurchaseTagRows: purchase.urdPurchaseTagRows,
                items,
            };
        })
        .sort((a, b) => b.qty - a.qty);
};

const fetchPurchaseTotals = async () => {
    const [purchases, tags, normalSold, karigar] = await Promise.all([
        getOrEmpty(`${baseURL}/get-unique-purchase-details`),
        getOrEmpty(`${baseURL}/get/opening-tags-entry`),
        axios.get(`${baseURL}/purchase-normal-sold`).catch(() => ({
            data: {},
        })),
        axios.get(`${baseURL}/purchase-karigar-qty`).catch(() => ({
            data: {},
        })),
    ]);

    const invoices = [
        ...new Set(
            (purchases.data || [])
                .map((p) => p.invoice)
                .filter(Boolean)
        ),
    ];

    const details = await Promise.all(
        invoices.map((invoice) =>
            axios.get(`${baseURL}/get-purchase-details/${invoice}`)
        )
    );

    const purchaseLines = details.flatMap(
        (res) => res.data?.repeatedData || []
    );

    return buildPurchaseTotals(
        purchaseLines,
        tags.data?.result || [],
        normalSold.data || {},
        karigar.data || {}
    );
};

const fetchUrdPurchaseTotals = async () => {
    const response = await getOrEmpty(`${baseURL}/get-purchases`);
    return buildUrdPurchaseTotals(response.data || []);
};

const Categorybyitem = () => {
    const [data, setData] = useState([]);
    const [purchaseTotals, setPurchaseTotals] = useState({});
    const [urdPurchaseTotals, setUrdPurchaseTotals] = useState({});
    const [loadError, setLoadError] = useState(false);
    const [loading, setLoading] = useState(true);
    const [openItems, setOpenItems] = useState({});
    const [invoice, setInvoice] = useState(null);

    useEffect(() => {
        const fetchSales = async () => {
            try {
                const response = await getOrEmpty(
                    `${baseURL}/get/repair-details`
                );

                setData(
                    (response.data || []).filter((row) =>
                        ['Sales', 'ConvertedInvoice'].includes(
                            row.transaction_status
                        )
                    )
                );
            } catch (error) {
                console.error('Error fetching sales details:', error);
                setLoadError(true);
            }
        };

        const fetchPurchases = async () => {
            try {
                setPurchaseTotals(await fetchPurchaseTotals());
            } catch (error) {
                console.error('Error fetching purchase details:', error);
                setLoadError(true);
            }
        };

        const fetchUrdPurchases = async () => {
            try {
                setUrdPurchaseTotals(await fetchUrdPurchaseTotals());
            } catch (error) {
                console.error('Error fetching URD purchase details:', error);
                setLoadError(true);
            }
        };

        Promise.all([
            fetchSales(),
            fetchPurchases(),
            fetchUrdPurchases(),
        ]).finally(() => setLoading(false));
    }, []);

    const report = useMemo(
        () => buildReport(data, purchaseTotals, urdPurchaseTotals),
        [data, purchaseTotals, urdPurchaseTotals]
    );

    const handleViewDetails = async (invoiceNumber) => {
        try {
            const response = await axios.get(
                `${baseURL}/get-repair-details/${invoiceNumber}`
            );

            setInvoice(response.data);
        } catch (error) {
            console.error('Error fetching invoice details:', error);
        }
    };

    const toggleItem = (key) =>
        setOpenItems((prev) => ({
            ...prev,
            [key]: !prev[key],
        }));

    const handleDownloadExcel = () => {
        if (!report.length) return;

        const categorySummary = report.map((c) => ({
            Category: c.category,
            'Purchase Gross Wt': Number(c.purchaseOnlyGross.toFixed(3)),
            'Purchase Available Wt': Number(c.purchaseAvailable.toFixed(3)),
            'Purchase Sold Wt': Number(c.purchaseSold.toFixed(3)),
            'Purchase Other Status Wt': Number(c.purchaseOther.toFixed(3)),
            'Karigar Wt': Number(c.karigarQty.toFixed(3)),
            'Manufacturing Gross Wt': Number(c.manufacturingGross.toFixed(3)),
            'Manufacturing Available Wt': Number(c.manufacturingAvailable.toFixed(3)),
            'Manufacturing Sold Wt': Number(c.manufacturingSold.toFixed(3)),
            'Manufacturing Other Status Wt': Number(c.manufacturingOther.toFixed(3)),
            'URD Purchase Gross Wt': Number(c.urdPurchaseGross.toFixed(3)),
            'Total Gross Wt': Number(c.purchaseGross.toFixed(3)),
            'Total Sold Wt': Number(c.soldWt.toFixed(3)),
            'Total Available Wt': Number(c.availableWt.toFixed(3)),
        }));

        const itemSummary = report.flatMap((c) =>
            c.items.map((item) => ({
                Category: c.category,
                Item: item.name,
                'Total Qty': item.qty,
                'Gross Weight': Number(item.gross.toFixed(3)),
                'Stone Weight': Number(item.stone.toFixed(3)),
                'Net Weight': Number(item.net.toFixed(3)),
                'Wastage Weight': Number(item.wastage.toFixed(3)),
                'Total Weight AV': Number(item.totalAv.toFixed(3)),
            }))
        );

        const tagRow = (category, row) => ({
            Category: category,
            Source: row.Source || '',
            Status: row.Status || '',
            'Opening Tag ID': row.opentag_id || '',
            'Tag ID': row.tag_id || '',
            Barcode: row.PCode_BarCode || '',
            'Product Name': row.product_Name || row.product_name || '',
            'Sub Category': row.sub_category || '',
            'Stock Point': row.Stock_Point || '',
            Invoice: row.invoice || '',
            'Account Name': row.account_name || '',
            Date: formatDate(row.date),
            Qty: number(row.pcs),
            'Gross Weight': number(row.Gross_Weight),
            'Stone Weight': number(row.Stones_Weight),
            'Net Weight': number(row.Weight_BW),
            'Wastage Weight': number(row.WastageWeight),
            'Total Weight AW': number(row.TotalWeight_AW),
        });

        const tagDetails = report.flatMap((c) =>
            [...c.purchaseRows, ...c.manufacturingRows].map((row) =>
                tagRow(c.category, row)
            )
        );

        const urdDetails = report.flatMap((c) =>
            (c.urdRows || []).map((row) => ({
                Category: c.category,
                Source: 'URD Purchase',
                'URD Purchase No': row.urdpurchase_number || '',
                Date: formatDate(row.date),
                'After Melting Pure Value': number(
                    row.after_melting_pure_value
                ),
            }))
        );

        const salesDetails = data.map((row) => ({
            'Invoice No': row.invoice_number || '',
            Date: formatDate(row.date),
            Category: row.category || 'UNCATEGORIZED',
            Item: row.product_name || '',
            'Metal Type': row.metal_type || '',
            Purity: row.purity || '',
            Qty: number(row.qty),
            'Gross Weight': number(row.gross_weight),
            'Stone Weight': number(row.stone_weight),
            'Net Weight': number(row.weight_bw),
            'Wastage Weight': number(row.wastage_weight),
            'Total Weight AV': number(row.total_weight_av),
            'Sale Status': row.sale_status || '',
            Status: row.status || '',
            'Transaction Status': row.transaction_status || '',
            'Order Status': row.order_status || '',
        }));

        const workbook = XLSX.utils.book_new();

        [
            [categorySummary, 'Category Summary'],
            [itemSummary, 'Item Summary'],
            [tagDetails, 'Purchase Manufacturing Tags'],
            [urdDetails, 'URD Purchase Details'],
            [salesDetails, 'Sales Details'],
        ].forEach(([sheetRows, name]) =>
            XLSX.utils.book_append_sheet(
                workbook,
                XLSX.utils.json_to_sheet(sheetRows),
                name
            )
        );

        const buffer = XLSX.write(workbook, {
            bookType: 'xlsx',
            type: 'array',
        });

        const today = new Date().toLocaleDateString('en-CA');

        saveAs(
            new Blob([buffer]),
            `Category_Item_Report_${today}.xlsx`
        );
    };

    const columns = useMemo(() => {
        const weight = (header, accessor) => ({
            Header: header,
            accessor,
            Cell: ({ value }) => (Number(value) || 0).toFixed(3),
        });

        return [
            {
                Header: '',
                id: 'expander',
                Cell: ({ row }) => (
                    <span {...row.getToggleRowExpandedProps()}>
                        {row.isExpanded ? (
                            <FaChevronDown />
                        ) : (
                            <FaChevronRight />
                        )}
                    </span>
                ),
            },
            {
                Header: 'Category',
                accessor: 'category',
            },
            weight('Total Gross Wt (g)', 'purchaseGross'),
            weight('Total Sold Wt (g)', 'soldWt'),
            weight('Karigar Wt (g)', 'karigarQty'),
            weight('Total Available Wt (g)', 'availableWt'),
        ];
    }, []);

    const renderSales = (rows) => (
        <Table bordered size="sm" responsive className="mb-0">
            <thead>
                <tr>
                    {[
                        'Invoice No.',
                        'Date',
                        'Metal Type',
                        'Purity',
                        'Qty',
                        'Gross Wt (g)',
                        'Stone Wt (g)',
                        'Net Wt (g)',
                        'Wastage Wt (g)',
                        'Total Wt AV (g)',
                        'Sale Status',
                        'Status',
                        'Transaction Status',
                        'Order Status',
                        'Actions',
                    ].map((h) => (
                        <th key={h}>{h}</th>
                    ))}
                </tr>
            </thead>

            <tbody>
                {rows.map((row, i) => (
                    <tr key={row.id || `${row.invoice_number}-${i}`}>
                        <td>{row.invoice_number || 'N/A'}</td>
                        <td>{formatDate(row.date)}</td>
                        <td>{row.metal_type || 'N/A'}</td>
                        <td>{row.purity || 'N/A'}</td>
                        <td>{row.qty || 0}</td>

                        {[
                            'gross_weight',
                            'stone_weight',
                            'weight_bw',
                            'wastage_weight',
                            'total_weight_av',
                        ].map((key) => (
                            <td key={key}>
                                {number(row[key]).toFixed(3)}
                            </td>
                        ))}

                        {[
                            'sale_status',
                            'status',
                            'transaction_status',
                            'order_status',
                        ].map((key) => (
                            <td key={key}>{row[key] || 'N/A'}</td>
                        ))}

                        <td>
                            <FaEye
                                style={{
                                    cursor: 'pointer',
                                    color: 'green',
                                }}
                                onClick={() =>
                                    handleViewDetails(row.invoice_number)
                                }
                            />
                        </td>
                    </tr>
                ))}
            </tbody>
        </Table>
    );

    // Displays every individual opening-tag record.
    const renderTagRows = (rows) => (
        <Table bordered size="sm" responsive className="mb-0">
            <thead>
                <tr>
                    {[
                        'Tag ID',
                        'Barcode',
                        'Product',
                        'Sub Category',
                        'Source',
                        'Status',
                        'Stock Point',
                        'Invoice',
                        'Date',
                        'Qty',
                        'Gross Wt (g)',
                        'Stone Wt (g)',
                        'Net Wt (g)',
                        'Wastage Wt (g)',
                        'Total Wt AW (g)',
                    ].map((heading) => (
                        <th key={heading}>{heading}</th>
                    ))}
                </tr>
            </thead>

            <tbody>
                {rows.map((tag, index) => (
                    <tr key={tag.opentag_id || `${tag.tag_id}-${index}`}>
                        <td>{tag.tag_id || 'N/A'}</td>
                        <td>{tag.PCode_BarCode || 'N/A'}</td>
                        <td>
                            {tag.product_Name || tag.product_name || 'N/A'}
                        </td>
                        <td>{tag.sub_category || 'N/A'}</td>
                        <td>{tag.Source || 'N/A'}</td>
                        <td>
                            <span
                                className={
                                    String(tag.Status || '').toLowerCase() === 'available'
                                        ? 'text-success fw-bold'
                                        : String(tag.Status || '').toLowerCase() === 'sold'
                                            ? 'text-danger fw-bold'
                                            : 'text-warning fw-bold'
                                }
                            >
                                {tag.Status || 'N/A'}
                            </span>
                        </td>
                        <td>{tag.Stock_Point || 'N/A'}</td>
                        <td>{tag.invoice || 'N/A'}</td>
                        <td>{formatDate(tag.date)}</td>
                        <td>{number(tag.pcs)}</td>
                        <td>{number(tag.Gross_Weight).toFixed(3)}</td>
                        <td>{number(tag.Stones_Weight).toFixed(3)}</td>
                        <td>{number(tag.Weight_BW).toFixed(3)}</td>
                        <td>{number(tag.WastageWeight).toFixed(3)}</td>
                        <td>{number(tag.TotalWeight_AW).toFixed(3)}</td>
                    </tr>
                ))}
            </tbody>
        </Table>
    );

    // Purchase lines show here even when no tag has been created
    const renderPurchaseLines = (lines) => (
        <Table bordered size="sm" responsive>
            <thead>
                <tr>
                    {['Invoice', 'Stock Type', 'Pcs', 'Gross Wt (g)'].map((h) => (
                        <th key={h}>{h}</th>
                    ))}
                </tr>
            </thead>
            <tbody>
                {lines.map((line) => (
                    <tr key={line.id}>
                        <td>{line.invoice || 'N/A'}</td>
                        <td>
                            {line.stock_type === 'Normal Gold'
                                ? 'Raw Gold'
                                : line.stock_type || '-'}
                        </td>
                        <td>{number(line.pcs)}</td>
                        <td>{number(line.gross_weight).toFixed(3)}</td>
                    </tr>
                ))}
            </tbody>
        </Table>
    );

    const renderItems = ({ row }) => {
        const category = row.original;

        return (
            <div
                style={{
                    padding: '20px',
                    backgroundColor: '#f8f9fa',
                }}
            >
                <h6 className="mb-2">Purchase Entries</h6>

                {category.purchaseLines.length ? (
                    renderPurchaseLines(category.purchaseLines)
                ) : (
                    <p className="text-muted">No purchases added.</p>
                )}

                <h6 className="mb-2">Purchase Stock</h6>

                {category.purchaseRows?.length ? (
                    renderTagRows(category.purchaseRows)
                ) : (
                    <p className="text-muted">No purchase tag records found.</p>
                )}

                <div className="mt-3 mb-3">
                    <strong>Purchase Gross:</strong>{' '}
                    {category.purchaseOnlyGross.toFixed(3)} g
                    {' | '}
                    <strong className="text-success">Available:</strong>{' '}
                    {category.purchaseAvailable.toFixed(3)} g
                    {' | '}
                    <strong className="text-danger">Sold:</strong>{' '}
                    {category.purchaseSold.toFixed(3)} g
                    {' | '}
                    <strong>Given to Karigar:</strong>{' '}
                    {category.karigarQty.toFixed(3)} g
                    {' | '}
                    <strong className="text-warning">Other Status:</strong>{' '}
                    {category.purchaseOther.toFixed(3)} g
                </div>

                <hr />

                <h6 className="mb-2">Manufacturing Stock</h6>

                {category.manufacturingRows?.length ? (
                    renderTagRows(category.manufacturingRows)
                ) : (
                    <p className="text-muted">
                        No manufacturing tag records found.
                    </p>
                )}

                <div className="mt-3 mb-3">
                    <strong>Manufacturing Gross:</strong>{' '}
                    {category.manufacturingGross.toFixed(3)} g
                    {' | '}
                    <strong className="text-success">Available:</strong>{' '}
                    {category.manufacturingAvailable.toFixed(3)} g
                    {' | '}
                    <strong className="text-danger">Sold:</strong>{' '}
                    {category.manufacturingSold.toFixed(3)} g
                    {' | '}
                    <strong className="text-warning">Other Status:</strong>{' '}
                    {category.manufacturingOther.toFixed(3)} g
                </div>

                <hr />

                <h6 className="mb-2">URD Purchase</h6>

                {category.urdPurchaseTagRows?.length ? (
                    <>
                        <p className="mb-2 fw-semibold">
                            URD Purchase Tags (Source = URD Purchase)
                        </p>
                        {renderTagRows(category.urdPurchaseTagRows)}
                        <div className="mt-3 mb-3">
                            <strong>URD Tag Gross:</strong>{' '}
                            {category.urdPurchaseTagGross.toFixed(3)} g
                            {' | '}
                            <strong className="text-success">Available:</strong>{' '}
                            {category.urdPurchaseTagAvailable.toFixed(3)} g
                            {' | '}
                            <strong className="text-danger">Sold:</strong>{' '}
                            {category.urdPurchaseTagSold.toFixed(3)} g
                            {' | '}
                            <strong className="text-warning">Other Status:</strong>{' '}
                            {category.urdPurchaseTagOther.toFixed(3)} g
                        </div>
                    </>
                ) : (
                    <p className="text-muted">No URD Purchase tag records found.</p>
                )}

                <p className="mb-2 fw-semibold mt-3">URD Purchases (After Melting Pure Value)</p>
                <Table bordered size="sm" responsive>
                    <thead>
                        <tr>
                            <th>Source</th>
                            <th>URD Purchase No.</th>
                            <th>Date</th>
                            <th>After Melting Pure Value (g)</th>
                        </tr>
                    </thead>

                    <tbody>
                        {(category.urdRows || []).length ? (
                            category.urdRows.map((urd, i) => (
                                <tr key={`urd-${i}`}>
                                    <td>URD Purchase</td>
                                    <td>{urd.urdpurchase_number || 'N/A'}</td>
                                    <td>{formatDate(urd.date)}</td>
                                    <td>
                                        {number(urd.after_melting_pure_value).toFixed(3)}
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="4" className="text-center">
                                    No URD records found.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </Table>

                <hr />

                <h6 className="mb-2">Sales Details</h6>

                {category.items.length ? (
                    category.items.map((item) => {
                        const key = `${category.category}|${item.name}`;

                        return (
                            <div key={key} className="mb-3">
                                <div
                                    onClick={() => toggleItem(key)}
                                    style={{
                                        cursor: 'pointer',
                                        padding: '10px',
                                        background: '#fff',
                                        border: '1px solid #dee2e6',
                                    }}
                                >
                                    {openItems[key] ? (
                                        <FaChevronDown />
                                    ) : (
                                        <FaChevronRight />
                                    )}{' '}
                                    <strong>{item.name}</strong>
                                    <span className="ms-3">
                                        Qty: {item.qty}
                                    </span>
                                    <span className="ms-3">
                                        Gross: {item.gross.toFixed(3)} g
                                    </span>
                                </div>

                                {openItems[key] && (
                                    <div className="mt-2">
                                        {renderSales(item.rows)}
                                    </div>
                                )}
                            </div>
                        );
                    })
                ) : (
                    <p className="text-muted">No sales records found.</p>
                )}
            </div>
        );
    };

    return (
        <div className="main-container">
            <div className="payments-table-container">
                <Row className="mb-3">
                    <Col className="d-flex justify-content-between align-items-center">
                        <h3>Category Wise Report</h3>

                        <Button
                            variant="success"
                            onClick={handleDownloadExcel}
                            disabled={loading || !report.length}
                            className="d-flex align-items-center gap-2"
                        >
                            <FaFileExcel />
                            Download Excel
                        </Button>
                    </Col>
                </Row>

                {!loading && loadError && (
                    <p className="text-muted">
                        Some data could not be loaded, so totals may be incomplete. Please refresh.
                    </p>
                )}

                {loading ? (
                    <p>Loading...</p>
                ) : report.length ? (
                    <DataTable
                        columns={columns}
                        data={report}
                        renderRowSubComponent={renderItems}
                    />
                ) : (
                    !loadError && <p className="text-muted">No data added yet.</p>
                )}

                <StockTypeSummary />
            </div>

            <Modal
                show={!!invoice}
                onHide={() => setInvoice(null)}
                size="xl"
                className="m-auto"
            >
                <Modal.Header closeButton>
                    <Modal.Title>Invoice Details</Modal.Title>
                </Modal.Header>

                <Modal.Body style={{ fontSize: '13px' }}>
                    {invoice && (
                        <>
                            <h5>Customer Info</h5>

                            <Table bordered>
                                <tbody>
                                    {[
                                        ['Customer ID', 'customer_id'],
                                        ['Mobile', 'mobile'],
                                        ['Account Name', 'account_name'],
                                        ['Email', 'email'],
                                        ['Address', 'address1'],
                                        ['Invoice Number', 'invoice_number'],
                                        ['Total Amount', 'net_amount'],
                                    ].map(([label, key]) => (
                                        <tr key={key}>
                                            <td>{label}</td>
                                            <td>
                                                {invoice.uniqueData?.[key] || 'N/A'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </Table>

                            <h5>Products</h5>

                            <Table
                                bordered
                                responsive
                                style={{ whiteSpace: 'nowrap' }}
                            >
                                <thead>
                                    <tr>
                                        {[
                                            'BarCode',
                                            'Product Name',
                                            'Category',
                                            'Metal',
                                            'Purity',
                                            'Gross Wt',
                                            'Stone Wt',
                                            'W.Wt',
                                            'Total Wt',
                                            'Qty',
                                            'Total Price',
                                        ].map((h) => (
                                            <th key={h}>{h}</th>
                                        ))}
                                    </tr>
                                </thead>

                                <tbody>
                                    {(invoice.repeatedData || []).map(
                                        (product, i) => (
                                            <tr key={i}>
                                                {[
                                                    'code',
                                                    'product_name',
                                                    'category',
                                                    'metal_type',
                                                    'purity',
                                                    'gross_weight',
                                                    'stone_weight',
                                                    'wastage_weight',
                                                    'total_weight_av',
                                                    'qty',
                                                    'total_price',
                                                ].map((key) => (
                                                    <td key={key}>
                                                        {product[key] ?? 'N/A'}
                                                    </td>
                                                ))}
                                            </tr>
                                        )
                                    )}
                                </tbody>
                            </Table>
                        </>
                    )}
                </Modal.Body>

                <Modal.Footer>
                    <Button
                        variant="secondary"
                        onClick={() => setInvoice(null)}
                    >
                        Close
                    </Button>
                </Modal.Footer>
            </Modal>
        </div>
    );
};

export default Categorybyitem;