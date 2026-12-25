import React, { useEffect, useMemo, useState } from 'react';
import DataTable from '../SalesBalanceReport/ExpandedTable';
import { FaEye, FaChevronDown, FaChevronRight, FaFileExcel } from 'react-icons/fa';
import { Button, Row, Col, Modal, Table } from 'react-bootstrap';
import axios from 'axios';
import baseURL from '../../../../Url/NodeBaseURL';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

const sum = (rows, key) =>
    rows.reduce((total, row) => total + (parseFloat(row[key]) || 0), 0);

const formatDate = (value) =>
    value ? new Date(value).toLocaleDateString('en-GB').replace(/\//g, '-') : 'N/A';

// "Gold 999", "GOLD999 " and "gold999" are treated as the same category
const categoryKey = (name) =>
    (name || '').replace(/\s+/g, '').toUpperCase() || 'UNCATEGORIZED';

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

// Adds up every purchase line of the same category (same logic as the Purchases screen)
const buildPurchaseTotals = (lines, tags, normalSold) => {
    const taggedSold = {};
    tags.forEach((entry) => {
        if (String(entry.Status || '').trim().toLowerCase() === 'sold') {
            const key = String(entry.tag_id);
            taggedSold[key] = (taggedSold[key] || 0) + (Number(entry.Gross_Weight) || 0);
        }
    });

    const countedTags = new Set(); // never count the same tag_id twice
    const totals = {};

    lines.forEach((line) => {
        const key = categoryKey(line.category);
        if (!totals[key]) {
            totals[key] = { name: (line.category || '').trim(), purchaseGross: 0, soldWt: 0 };
        }

        totals[key].purchaseGross += parseFloat(line.gross_weight) || 0;
        totals[key].soldWt += Number(normalSold[line.id]) || 0;

        const tagId = String(line.tag_id);
        if (!countedTags.has(tagId)) {
            countedTags.add(tagId);
            totals[key].soldWt += taggedSold[tagId] || 0;
        }
    });

    return totals;
};

// Sums after_melting_pure_value from URD purchases, grouped by normalized category.
// Rows with null/blank category or null after_melting_pure_value are ignored.
const buildUrdPurchaseTotals = (urdRows) => {
    const totals = {};

    (urdRows || []).forEach((row) => {
        const key = categoryKey(row.category);
        if (!row.category) return; // skip rows without a category
        const value = parseFloat(row.after_melting_pure_value);
        if (!Number.isFinite(value)) return; // skip null / non-numeric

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

// Category -> items (product names) -> sale rows
// urdPurchaseTotals is merged into purchaseGross so Total Gross Wt includes URD stock.
const buildReport = (rows, purchaseTotals, urdPurchaseTotals) => {
    const salesByCategory = groupBy(rows, (row) => categoryKey(row.category));
    const keys = new Set([
        ...Object.keys(salesByCategory),
        ...Object.keys(purchaseTotals),
        ...Object.keys(urdPurchaseTotals),
    ]);

    return [...keys]
        .map((key) => {
            const categoryRows = salesByCategory[key] || [];
            const purchase = purchaseTotals[key] || { name: '', purchaseGross: 0, soldWt: 0 };
            const urd = urdPurchaseTotals[key] || { name: '', urdPurchaseGross: 0, rows: [] };

            const combinedGross = purchase.purchaseGross + urd.urdPurchaseGross;

            // Item rows: purchase/tag stock + a synthetic URD row so the table
            // total row sums purchase gross and URD value together.
            const items = Object.entries(
                groupBy(categoryRows, (row) => (row.product_name || '').trim() || 'UNNAMED ITEM')
            )
                .map(([name, itemRows]) => ({ name, rows: itemRows, ...totalsOf(itemRows) }))
                .sort((a, b) => b.qty - a.qty);

            return {
                category:
                    purchase.name ||
                    urd.name ||
                    (categoryRows[0]?.category || '').trim() ||
                    'UNCATEGORIZED',
                ...totalsOf(categoryRows),
                purchaseGross: combinedGross,
                urdPurchaseGross: urd.urdPurchaseGross,
                urdRows: urd.rows,
                soldWt: purchase.soldWt,
                availableWt: Math.max(0, combinedGross - purchase.soldWt),
                items,
            };
        })
        .sort((a, b) => b.qty - a.qty);
};

const fetchPurchaseTotals = async () => {
    const [purchases, tags, normalSold] = await Promise.all([
        axios.get(`${baseURL}/get-unique-purchase-details`),
        axios.get(`${baseURL}/get/opening-tags-entry`),
        axios.get(`${baseURL}/purchase-normal-sold`).catch(() => ({ data: {} })),
    ]);

    const invoices = [...new Set(purchases.data.map((p) => p.invoice).filter(Boolean))];
    const details = await Promise.all(
        invoices.map((invoice) => axios.get(`${baseURL}/get-purchase-details/${invoice}`))
    );

    return buildPurchaseTotals(
        details.flatMap((res) => res.data.repeatedData || []),
        tags.data?.result || [],
        normalSold.data || {}
    );
};

const fetchUrdPurchaseTotals = async () => {
    const response = await axios.get(`${baseURL}/get-purchases`);
    return buildUrdPurchaseTotals(response.data || []);
};

const Categorybyitem = () => {
    const [data, setData] = useState([]);
    const [purchaseTotals, setPurchaseTotals] = useState({});
    const [urdPurchaseTotals, setUrdPurchaseTotals] = useState({});
    const [purchaseError, setPurchaseError] = useState(false);
    const [urdPurchaseError, setUrdPurchaseError] = useState(false);
    const [loading, setLoading] = useState(true);
    const [openItems, setOpenItems] = useState({});
    const [invoice, setInvoice] = useState(null);

    useEffect(() => {
        const fetchSales = async () => {
            try {
                // All sale rows, not one row per invoice
                const response = await axios.get(`${baseURL}/get/repair-details`);
                setData(response.data.filter((row) =>
                    ['Sales', 'ConvertedInvoice'].includes(row.transaction_status)
                ));
            } catch (error) {
                console.error('Error fetching sales details:', error);
            }
        };

        const fetchPurchases = async () => {
            try {
                setPurchaseTotals(await fetchPurchaseTotals());
            } catch (error) {
                console.error('Error fetching purchase details:', error);
                setPurchaseError(true);
            }
        };

        const fetchUrdPurchases = async () => {
            try {
                setUrdPurchaseTotals(await fetchUrdPurchaseTotals());
            } catch (error) {
                console.error('Error fetching URD purchase details:', error);
                setUrdPurchaseError(true);
            }
        };

        Promise.all([fetchSales(), fetchPurchases(), fetchUrdPurchases()])
            .finally(() => setLoading(false));
    }, []);

    const report = useMemo(
        () => buildReport(data, purchaseTotals, urdPurchaseTotals),
        [data, purchaseTotals, urdPurchaseTotals]
    );

    const handleViewDetails = async (invoiceNumber) => {
        try {
            const response = await axios.get(`${baseURL}/get-repair-details/${invoiceNumber}`);
            setInvoice(response.data);
        } catch (error) {
            console.error('Error fetching invoice details:', error);
        }
    };

    const toggleItem = (key) =>
        setOpenItems((prev) => ({ ...prev, [key]: !prev[key] }));

    const handleDownloadExcel = () => {
        if (!report.length) return;

        const categorySummary = report.map((c) => ({
            'Category': c.category,
            'Purchase Gross Wt': Number(c.purchaseGross.toFixed(3)),
            'URD Purchase Gross Wt': Number((c.urdPurchaseGross || 0).toFixed(3)),
            'Total Sold Qty': Number(c.soldWt.toFixed(3)),
            'Total Available Qty': Number(c.availableWt.toFixed(3)),
        }));

        const summary = report.flatMap((c) =>
            c.items.map((item) => ({
                'Category': c.category,
                'Item': item.name,
                'Total Qty': item.qty,
                'Gross Weight': Number(item.gross.toFixed(3)),
                'Stone Weight': Number(item.stone.toFixed(3)),
                'Net Weight': Number(item.net.toFixed(3)),
                'Wastage Weight': Number(item.wastage.toFixed(3)),
                'Total Weight AV': Number(item.totalAv.toFixed(3)),
            }))
        );

        const urdDetails = report.flatMap((c) =>
            (c.urdRows || []).map((row) => ({
                'Category': c.category,
                'Source': 'URD Purchase',
                'URD Purchase No': row.urdpurchase_number || '',
                'Date': formatDate(row.date),
                'After Melting Pure Value': Number(row.after_melting_pure_value) || 0,
            }))
        );

        const details = data.map((row) => ({
            'Invoice No': row.invoice_number || '',
            'Date': formatDate(row.date),
            'Category': row.category || 'UNCATEGORIZED',
            'Item': row.product_name || '',
            'Metal Type': row.metal_type || '',
            'Purity': row.purity || '',
            'Qty': Number(row.qty) || 0,
            'Gross Weight': Number(row.gross_weight) || 0,
            'Stone Weight': Number(row.stone_weight) || 0,
            'Net Weight': Number(row.weight_bw) || 0,
            'Wastage Weight': Number(row.wastage_weight) || 0,
            'Total Weight AV': Number(row.total_weight_av) || 0,
            'Sale Status': row.sale_status || '',
            'Status': row.status || '',
            'Transaction Status': row.transaction_status || '',
            'Order Status': row.order_status || '',
        }));

        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(categorySummary), 'Category Summary');
        XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(summary), 'Item Summary');
        XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(urdDetails), 'URD Purchase Details');
        XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(details), 'Sales Details');

        const buffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
        const today = new Date().toLocaleDateString('en-CA');
        saveAs(new Blob([buffer]), `Category_Item_Report_${today}.xlsx`);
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
                        {row.isExpanded ? <FaChevronDown /> : <FaChevronRight />}
                    </span>
                ),
            },
            { Header: 'Category', accessor: 'category' },
            weight('Total Gross Wt (g)', 'purchaseGross'),
            weight('Total Sold Qty (g)', 'soldWt'),
            weight('Total Available Qty (g)', 'availableWt'),
        ];
    }, []);

    const renderSales = (rows) => (
        <Table bordered size="sm" responsive className="mb-0">
            <thead>
                <tr>
                    {['Invoice No.', 'Date', 'Metal Type', 'Purity', 'Qty', 'Gross Wt (g)',
                        'Stone Wt (g)', 'Net Wt (g)', 'Wastage Wt (g)', 'Total Wt AV (g)',
                        'Sale Status', 'Status', 'Transaction Status', 'Order Status', 'Actions']
                        .map((h) => <th key={h}>{h}</th>)}
                </tr>
            </thead>
            <tbody>
                {rows.map((row, i) => (
                    <tr key={i}>
                        <td>{row.invoice_number || 'N/A'}</td>
                        <td>{formatDate(row.date)}</td>
                        <td>{row.metal_type || 'N/A'}</td>
                        <td>{row.purity || 'N/A'}</td>
                        <td>{row.qty || 0}</td>
                        {['gross_weight', 'stone_weight', 'weight_bw', 'wastage_weight', 'total_weight_av']
                            .map((key) => <td key={key}>{(parseFloat(row[key]) || 0).toFixed(3)}</td>)}
                        {['sale_status', 'status', 'transaction_status', 'order_status']
                            .map((key) => <td key={key}>{row[key] || 'N/A'}</td>)}
                        <td>
                            <FaEye
                                style={{ cursor: 'pointer', color: 'green' }}
                                onClick={() => handleViewDetails(row.invoice_number)}
                            />
                        </td>
                    </tr>
                ))}
            </tbody>
        </Table>
    );

    const renderItems = ({ row }) => {
        const category = row.original;
        const urdRows = category.urdRows || [];

        return (
            <div style={{ padding: '20px', backgroundColor: '#f8f9fa' }}>
                <Table bordered responsive>
                    <thead>
                        <tr>
                            {['Source', 'Item Name / Ref', 'Date', 'Qty', 'Gross Wt (g)',
                                'Stone Wt (g)', 'Net Wt (g)', 'Wastage Wt (g)', 'Total Wt AV (g)']
                                .map((h) => <th key={h}>{h}</th>)}
                        </tr>
                    </thead>
                    <tbody>
                        {category.items.map((item) => {
                            const key = `${category.category}|${item.name}`;
                            return (
                                <React.Fragment key={key}>
                                    <tr onClick={() => toggleItem(key)} style={{ cursor: 'pointer' }}>
                                        <td>Purchase / Tag Entry</td>
                                        <td>
                                            {openItems[key] ? <FaChevronDown /> : <FaChevronRight />}{' '}
                                            {item.name}
                                        </td>
                                        <td>—</td>
                                        <td>{item.qty}</td>
                                        {['gross', 'stone', 'net', 'wastage', 'totalAv']
                                            .map((k) => <td key={k}>{item[k].toFixed(3)}</td>)}
                                    </tr>
                                    {openItems[key] && (
                                        <tr>
                                            <td colSpan="9">{renderSales(item.rows)}</td>
                                        </tr>
                                    )}
                                </React.Fragment>
                            );
                        })}

                        {urdRows.map((urd, i) => (
                            <tr key={`urd-${i}`}>
                                <td>URD Purchase</td>
                                <td>{urd.urdpurchase_number || 'N/A'}</td>
                                <td>{formatDate(urd.date)}</td>
                                <td>—</td>
                                <td>{(parseFloat(urd.after_melting_pure_value) || 0).toFixed(3)}</td>
                                <td>—</td>
                                <td>—</td>
                                <td>—</td>
                                <td>—</td>
                            </tr>
                        ))}
                    </tbody>
                </Table>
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
                            disabled={loading}
                            className="d-flex align-items-center gap-2"
                        >
                            <FaFileExcel />
                            Download Excel
                        </Button>
                    </Col>
                </Row>

                {purchaseError && (
                    <p className="text-danger">
                        Purchase details could not be loaded, so purchase totals are not correct. Please refresh.
                    </p>
                )}

                {urdPurchaseError && (
                    <p className="text-danger">
                        URD purchase details could not be loaded, so URD stock totals are not included. Please refresh.
                    </p>
                )}

                {loading ? (
                    <p>Loading...</p>
                ) : (
                    <DataTable columns={columns} data={report} renderRowSubComponent={renderItems} />
                )}
            </div>

            <Modal show={!!invoice} onHide={() => setInvoice(null)} size="xl" className="m-auto">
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
                                            <td>{invoice.uniqueData[key]}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </Table>

                            <h5>Products</h5>
                            <Table bordered responsive style={{ whiteSpace: 'nowrap' }}>
                                <thead>
                                    <tr>
                                        {['BarCode', 'Product Name', 'Category', 'Metal', 'Purity', 'Gross Wt',
                                            'Stone Wt', 'W.Wt', 'Total Wt', 'Qty', 'Total Price']
                                            .map((h) => <th key={h}>{h}</th>)}
                                    </tr>
                                </thead>
                                <tbody>
                                    {invoice.repeatedData.map((product, i) => (
                                        <tr key={i}>
                                            {['code', 'product_name', 'category', 'metal_type', 'purity',
                                                'gross_weight', 'stone_weight', 'wastage_weight',
                                                'total_weight_av', 'qty', 'total_price']
                                                .map((key) => <td key={key}>{product[key]}</td>)}
                                        </tr>
                                    ))}
                                </tbody>
                            </Table>
                        </>
                    )}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setInvoice(null)}>Close</Button>
                </Modal.Footer>
            </Modal>
        </div>
    );
};

export default Categorybyitem;