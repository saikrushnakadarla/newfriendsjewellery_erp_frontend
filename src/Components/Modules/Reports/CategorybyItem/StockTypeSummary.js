import React, { useEffect, useState } from 'react';
import { Table, Form } from 'react-bootstrap';
import axios from 'axios';
import baseURL from '../../../../Url/NodeBaseURL';

// Database values stay the same, only the label on screen changes
const TYPES = ['Normal Gold', 'Gold Ornaments'];
const LABELS = { 'Normal Gold': 'Raw Gold', 'Gold Ornaments': 'Gold Ornaments' };
const num = (v) => Number(v) || 0;
const text = (v) => String(v || '').trim().toLowerCase();
const isGold = (metal) => text(metal) === 'gold';
const typeOf = (value) => (TYPES.includes(value) ? value : 'Not Set');

// A 404 from these APIs means "no records yet", not a failure
const getOrEmpty = (url) =>
    axios.get(url).catch((err) => {
        if (err.response?.status === 404) return { data: [] };
        throw err;
    });

const buildBalance = (lines, tags, urdRows, normalSold, karigar) => {
    // 'Not Set' is collected but never shown or added to the total
    const balance = { 'Normal Gold': 0, 'Gold Ornaments': 0, 'Not Set': 0 };
    const typeByTag = {};
    const typesByInvoice = {};
    const taggedWt = {};

    tags.forEach((tag) => {
        const key = `${tag.product_id}|${tag.tag_id}`;
        taggedWt[key] = (taggedWt[key] || 0) + num(tag.Gross_Weight);
    });

    // Purchase lines: untagged weight still in stock
    lines.forEach((line) => {
        if (!isGold(line.metal_type)) return;
        const type = typeOf(line.stock_type);
        const tagKey = `${line.product_id}|${line.tag_id}`;

        if (line.tag_id) typeByTag[tagKey] = type;

        const key = `${line.invoice}|${text(line.category)}`;
        (typesByInvoice[key] = typesByInvoice[key] || new Set()).add(type);

        if (line.Pricing === 'By Weight') {
            const untagged =
                num(line.gross_weight) -
                num(taggedWt[tagKey]) -
                num(normalSold[line.id]) -
                num(karigar[line.id]?.untagged);
            balance[type] += Math.max(0, untagged);
        }
    });

    // Tagged items that are still Available
    tags.forEach((tag) => {
        if (text(tag.Status) !== 'available') return;
        const source = text(tag.Source);

        if (source === 'manufacturing') {
            if (isGold(tag.metal_type)) balance['Gold Ornaments'] += num(tag.Gross_Weight);
            return;
        }
        if (source !== 'purchase') return;

        let type = typeByTag[`${tag.product_id}|${tag.tag_id}`];
        if (!type) {
            const found = typesByInvoice[`${tag.invoice}|${text(tag.category)}`];
            if (found && found.size === 1) type = [...found][0];
        }
        if (!type) {
            if (!isGold(tag.metal_type)) return;
            type = 'Not Set';
        }
        balance[type] += num(tag.Gross_Weight);
    });

    // URD melting weight
    urdRows.forEach((row) => {
        const value = parseFloat(row.after_melting_pure_value);
        if (!row.category || !Number.isFinite(value) || !isGold(row.metal)) return;
        balance[typeOf(row.stock_type)] += value;
    });

    return balance;
};

const StockTypeSummary = () => {
    const [balance, setBalance] = useState(null);
    const [filter, setFilter] = useState('All');
    const [error, setError] = useState(false);

    useEffect(() => {
        const load = async () => {
            try {
                const [purchases, tags, urd, sold, karigar] = await Promise.all([
                    getOrEmpty(`${baseURL}/get-unique-purchase-details`),
                    getOrEmpty(`${baseURL}/get/opening-tags-entry`),
                    getOrEmpty(`${baseURL}/get-purchases`),
                    axios.get(`${baseURL}/purchase-normal-sold`),
                    axios.get(`${baseURL}/purchase-karigar-qty`),
                ]);

                const invoices = [
                    ...new Set((purchases.data || []).map((p) => p.invoice).filter(Boolean)),
                ];
                const details = await Promise.all(
                    invoices.map((invoice) =>
                        axios.get(`${baseURL}/get-purchase-details/${invoice}`)
                    )
                );

                setBalance(
                    buildBalance(
                        details.flatMap((res) => res.data?.repeatedData || []),
                        tags.data?.result || [],
                        urd.data || [],
                        sold.data || {},
                        karigar.data || {}
                    )
                );
            } catch (err) {
                console.error('Error loading stock balance:', err);
                setError(true);
            }
        };

        load();
    }, []);

    if (error) return <p className="text-muted mt-3">Stock balance could not be loaded. Please refresh.</p>;
    if (!balance) return <p className="mt-3">Loading stock balance...</p>;
    // Nothing to show yet
    if (TYPES.every((type) => balance[type] === 0)) return null;

    const visible = filter === 'All' ? TYPES : [filter];
    const total = visible.reduce((s, type) => s + balance[type], 0);

    return (
        <div className="mt-4">
            <div className="d-flex justify-content-between align-items-center mb-2">
                <h5 className="mb-0">Gold Available Balance Stock</h5>
                <Form.Select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    style={{ width: '220px' }}
                >
                    <option value="All">All</option>
                    {TYPES.map((type) => (
                        <option key={type} value={type}>{LABELS[type]}</option>
                    ))}
                </Form.Select>
            </div>

            <Table bordered striped responsive>
                <thead>
                    <tr>
                        <th>Stock Type</th>
                        <th>Available Balance Wt (g)</th>
                    </tr>
                </thead>
                <tbody>
                    {visible.map((type) => (
                        <tr key={type}>
                            <td>{LABELS[type]}</td>
                            <td>{balance[type].toFixed(3)}</td>
                        </tr>
                    ))}
                    <tr className="fw-bold">
                        <td>Total</td>
                        <td>{total.toFixed(3)}</td>
                    </tr>
                </tbody>
            </Table>
        </div>
    );
};

export default StockTypeSummary;