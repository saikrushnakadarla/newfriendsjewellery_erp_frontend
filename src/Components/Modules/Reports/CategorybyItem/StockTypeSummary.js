import React, { useEffect, useState } from 'react';
import { Table, Form } from 'react-bootstrap';
import axios from 'axios';
import baseURL from '../../../../Url/NodeBaseURL';

const TYPES = ['Normal Gold', 'Gold Ornaments', 'Not Set'];
const num = (v) => Number(v) || 0;
const text = (v) => String(v || '').trim().toLowerCase();
const isGold = (metal) => text(metal) === 'gold';
const typeOf = (value) => (TYPES.includes(value) ? value : 'Not Set');

// Same Gross / Sold / Available rules as the Category Wise table
const buildSummary = (lines, tags, urdRows) => {
    const summary = {};
    TYPES.forEach((type) => {
        summary[type] = { gross: 0, sold: 0, available: 0 };
    });

    const typeByTag = {};
    const typesByInvoice = {};

    // Purchase invoice lines
    lines.forEach((line) => {
        if (!isGold(line.metal_type)) return;
        const type = typeOf(line.stock_type);
        summary[type].gross += num(line.gross_weight);

        if (line.tag_id) typeByTag[`${line.product_id}|${line.tag_id}`] = type;

        const key = `${line.invoice}|${text(line.category)}`;
        (typesByInvoice[key] = typesByInvoice[key] || new Set()).add(type);
    });

    // Opening tags
    tags.forEach((tag) => {
        const source = text(tag.Source);
        if (source !== 'purchase' && source !== 'manufacturing') return;

        const weight = num(tag.Gross_Weight);
        let type;

        if (source === 'manufacturing') {
            if (!isGold(tag.metal_type)) return;
            type = 'Gold Ornaments'; // made in the workshop
            summary[type].gross += weight;
        } else {
            type = typeByTag[`${tag.product_id}|${tag.tag_id}`];
            if (!type) {
                const found = typesByInvoice[`${tag.invoice}|${text(tag.category)}`];
                if (found && found.size === 1) type = [...found][0];
            }
            if (!type) {
                if (!isGold(tag.metal_type)) return;
                type = 'Not Set';
            }
        }

        if (text(tag.Status) === 'sold') summary[type].sold += weight;
        if (text(tag.Status) === 'available') summary[type].available += weight;
    });

    // URD melting entries
    urdRows.forEach((row) => {
        const value = parseFloat(row.after_melting_pure_value);
        if (!row.category || !Number.isFinite(value) || !isGold(row.metal)) return;

        const type = typeOf(row.stock_type);
        summary[type].gross += value;
        summary[type].available += value;
    });

    return summary;
};

const StockTypeSummary = () => {
    const [summary, setSummary] = useState(null);
    const [filter, setFilter] = useState('All');
    const [error, setError] = useState(false);

    useEffect(() => {
        const load = async () => {
            try {
                const [purchases, tags, urd] = await Promise.all([
                    axios.get(`${baseURL}/get-unique-purchase-details`),
                    axios.get(`${baseURL}/get/opening-tags-entry`),
                    axios.get(`${baseURL}/get-purchases`).catch((err) => {
                        if (err.response?.status === 404) return { data: [] };
                        throw err;
                    }),
                ]);

                const invoices = [
                    ...new Set((purchases.data || []).map((p) => p.invoice).filter(Boolean)),
                ];
                const details = await Promise.all(
                    invoices.map((invoice) =>
                        axios.get(`${baseURL}/get-purchase-details/${invoice}`)
                    )
                );

                setSummary(
                    buildSummary(
                        details.flatMap((res) => res.data?.repeatedData || []),
                        tags.data?.result || [],
                        urd.data || []
                    )
                );
            } catch (err) {
                console.error('Error loading stock type summary:', err);
                setError(true);
            }
        };

        load();
    }, []);

    if (error) return <p className="text-danger mt-3">Stock type summary could not be loaded.</p>;
    if (!summary) return <p className="mt-3">Loading stock type summary...</p>;

    const visible = filter === 'All' ? TYPES : [filter];
    const total = (key) => visible.reduce((s, type) => s + summary[type][key], 0);

    return (
        <div className="mt-4">
            <div className="d-flex justify-content-between align-items-center mb-2">
                <h5 className="mb-0">Gold Stock Type Summary</h5>
                <Form.Select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    style={{ width: '220px' }}
                >
                    <option value="All">All</option>
                    <option value="Normal Gold">Normal Gold</option>
                    <option value="Gold Ornaments">Gold Ornaments</option>
                </Form.Select>
            </div>

            <Table bordered striped responsive>
                <thead>
                    <tr>
                        <th>Stock Type</th>
                        <th>Total Gross Wt (g)</th>
                        <th>Total Sold Wt (g)</th>
                        <th>Total Available Wt (g)</th>
                    </tr>
                </thead>
                <tbody>
                    {visible.map((type) => (
                        <tr key={type}>
                            <td>{type}</td>
                            <td>{summary[type].gross.toFixed(3)}</td>
                            <td>{summary[type].sold.toFixed(3)}</td>
                            <td>{summary[type].available.toFixed(3)}</td>
                        </tr>
                    ))}
                    <tr className="fw-bold">
                        <td>Total</td>
                        <td>{total('gross').toFixed(3)}</td>
                        <td>{total('sold').toFixed(3)}</td>
                        <td>{total('available').toFixed(3)}</td>
                    </tr>
                </tbody>
            </Table>
        </div>
    );
};

export default StockTypeSummary;