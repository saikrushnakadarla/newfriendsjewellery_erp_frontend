import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import './BalanceSheet.css';
import baseURL from '../../../../Url/NodeBaseURL';

// ---------- Date helpers (local time, no UTC shift) ----------
const MIN_DATE = '2000-01-01';

const pad = (n) => String(n).padStart(2, '0');

const toInputDate = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const parseLocalDate = (str) => {
  if (!str) return null;
  const [y, m, d] = String(str).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
};

const formatDisplayDate = (str) => {
  const d = parseLocalDate(str);
  if (!d || isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

// ---------- Picker-only date input helpers ----------
// Block keyboard typing (Tab still works for navigation)
const blockTyping = (e) => {
  if (e.key !== 'Tab') e.preventDefault();
};

// Open the calendar popup when the field is clicked / focused
const openPicker = (e) => {
  try {
    if (typeof e.target.showPicker === 'function') e.target.showPicker();
  } catch (err) {
    // showPicker can throw if already open or not user-triggered; safe to ignore
  }
};

const BalanceSheet = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [balanceSheetData, setBalanceSheetData] = useState(null);
  const [asOnDate, setAsOnDate] = useState('');

  const todayStr = toInputDate(new Date());

  // Fetch Balance Sheet data (date can be passed explicitly to avoid stale state)
  const fetchBalanceSheet = async (date = asOnDate) => {
    if (!date) {
      setError('Please select a date');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await axios.get(`${baseURL}/ledger/balance-sheet`, {
        params: { as_on_date: date }
      });

      console.log('Balance Sheet Response:', response.data);

      if (response.data.success) {
        setBalanceSheetData(response.data);
      } else {
        setBalanceSheetData(null);
        setError(response.data.message || 'Failed to fetch Balance Sheet data');
      }
    } catch (err) {
      console.error('Error fetching Balance Sheet:', err);
      setBalanceSheetData(null);
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          'Failed to fetch Balance Sheet data'
      );
    } finally {
      setLoading(false);
    }
  };

  // Handle date change (only valid picker values)
  const handleDateChange = (e) => {
    const { value } = e.target;

    // Ignore empty / out-of-range values (e.g. year 0202)
    if (!value || value < MIN_DATE || value > todayStr) return;

    setError(null);
    setAsOnDate(value);
  };

  // Format currency
  const formatCurrency = (amount) => {
    if (amount === null || amount === undefined || isNaN(amount)) return '₹0.00';
    return `₹${Number(amount).toFixed(2)}`;
  };


  // Set default date to today
  // useEffect(() => {
  //   const today = new Date();
  //   setAsOnDate(today.toISOString().split('T')[0]);
  // }, []);

  // // Auto-fetch on mount
  // useEffect(() => {
  //   if (asOnDate) {
  //     fetchBalanceSheet();
  //   }
  // }, []); 

    // Set default date to today
  useEffect(() => {
    const today = new Date();
    setAsOnDate(today.toISOString().split('T')[0]);
  }, []);

  // Auto-fetch once after date is populated
  const didAutoFetch = useRef(false);
  useEffect(() => {
    if (asOnDate && !didAutoFetch.current) {
      didAutoFetch.current = true;
      fetchBalanceSheet();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asOnDate]);

  // Set default date (today, local) AND fetch once on mount
  useEffect(() => {
    const today = toInputDate(new Date());
    setAsOnDate(today);
    fetchBalanceSheet(today);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  // Handle print
  const handlePrint = () => {
    window.print();
  };

  const displayDate = balanceSheetData?.as_on_date || asOnDate;

  return (
    <div className="bs-container">
      <div className="bs-header">
        <div className="bs-header-top">
          <h2>📋 Balance Sheet</h2>
          <div className="bs-header-actions">
            <button
              onClick={() => fetchBalanceSheet()}
              className="btn-refresh"
              disabled={loading}
            >
              🔄 Refresh
            </button>
            <button onClick={handlePrint} className="btn-print">
              🖨️ Print
            </button>
          </div>
        </div>
        <div className="bs-controls">
          <div className="date-picker">
            <label>As On:</label>
            <input
              type="date"
              value={asOnDate}
              onChange={handleDateChange}
              onKeyDown={blockTyping}
              onPaste={(e) => e.preventDefault()}
              onDrop={(e) => e.preventDefault()}
              onClick={openPicker}
              onFocus={openPicker}
              min={MIN_DATE}
              max={todayStr}
              className="date-input"
              style={{ cursor: 'pointer' }}
            />
            <button
              onClick={() => fetchBalanceSheet()}
              className="btn-generate"
              disabled={loading}
            >
              {loading ? '⏳ Loading...' : '📊 Generate'}
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="bs-error">
          <span className="error-icon">❌</span>
          {error}
        </div>
      )}

      {loading ? (
        <div className="bs-loading">
          <div className="loader"></div>
          <p>Generating Balance Sheet...</p>
        </div>
      ) : balanceSheetData ? (
        <div className="bs-content" id="print-area">
          <div className="bs-report-header">
            <h3>Balance Sheet</h3>
            <p className="bs-date">As on {formatDisplayDate(displayDate)}</p>
          </div>

          <div className="bs-grid">
            {/* Liabilities Side */}
            <div className="bs-side bs-liabilities">
              <h4 className="section-title liability-title">Liabilities</h4>
              <table className="bs-table">
                <thead>
                  <tr>
                    <th>Particulars</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {balanceSheetData.liabilities.details && balanceSheetData.liabilities.details.length > 0 ? (
                    balanceSheetData.liabilities.details.map((item, index) => (
                      <tr key={index}>
                        <td className="item-name">{item.account_name}</td>
                        <td className="item-amount text-right">{formatCurrency(item.balance)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="item-name">No Liabilities</td>
                      <td className="item-amount text-right">₹0.00</td>
                    </tr>
                  )}
                  <tr className="total-row">
                    <td className="total-label"><strong>Total Liabilities</strong></td>
                    <td className="total-amount text-right"><strong>{formatCurrency(balanceSheetData.liabilities.total)}</strong></td>
                  </tr>
                </tbody>
              </table>

              <h4 className="section-title equity-title" style={{ marginTop: '25px' }}>Equity</h4>
              <table className="bs-table">
                <tbody>
                  <tr>
                    <td className="item-name">Owner's Capital</td>
                    <td className="item-amount text-right">{formatCurrency(balanceSheetData.equity.total)}</td>
                  </tr>
                  {/* <tr>
                    <td className="item-name">Add: Net Profit</td>
                    <td className={`item-amount text-right ${balanceSheetData.equity.net_profit >= 0 ? 'profit-positive' : 'profit-negative'}`}>
                      {formatCurrency(balanceSheetData.equity.net_profit)}
                    </td>
                  </tr> */} 

                  <tr>
                    <td className="item-name">Add: Net Profit</td>
                    <td className={`item-amount text-right ${balanceSheetData.equity.net_profit >= 0 ? 'profit-positive' : 'profit-negative'}`}>
                      {formatCurrency(balanceSheetData.equity.net_profit)}
                    </td>
                  </tr>
                  {balanceSheetData.equity.balancing_plug !== undefined && balanceSheetData.equity.balancing_plug !== 0 && (
                    <tr>
                      <td className="item-name">Adjustment (Unposted Purchases)</td>
                      <td className="item-amount text-right">
                        {formatCurrency(balanceSheetData.equity.balancing_plug)}
                      </td>
                    </tr>
                  )}

                  <tr className="total-row">
                    <td className="total-label"><strong>Total Equity</strong></td>
                    <td className="total-amount text-right"><strong>{formatCurrency(balanceSheetData.equity.total_equity)}</strong></td>
                  </tr>
                </tbody>
              </table>

              <div className="bs-total-box">
                <div className="total-box-label">Total Liabilities & Equity</div>
                <div className="total-box-amount">{formatCurrency(balanceSheetData.verification.total_liabilities_equity)}</div>
              </div>
            </div>

            {/* Assets Side */}
            <div className="bs-side bs-assets">
              <h4 className="section-title asset-title">Assets</h4>
              <table className="bs-table">
                <thead>
                  <tr>
                    <th>Particulars</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {balanceSheetData.assets.details && balanceSheetData.assets.details.length > 0 ? (
                    balanceSheetData.assets.details.map((item, index) => (
                      <tr key={index}>
                        <td className="item-name">{item.account_name}</td>
                        <td className="item-amount text-right">{formatCurrency(item.balance)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="item-name">No Assets</td>
                      <td className="item-amount text-right">₹0.00</td>
                    </tr>
                  )}
                  <tr className="total-row">
                    <td className="total-label"><strong>Total Assets</strong></td>
                    <td className="total-amount text-right"><strong>{formatCurrency(balanceSheetData.assets.total)}</strong></td>
                  </tr>
                </tbody>
              </table>

              <div className="bs-total-box">
                <div className="total-box-label">Total Assets</div>
                <div className="total-box-amount">{formatCurrency(balanceSheetData.assets.total)}</div>
              </div>
            </div>
          </div>

          {/* Verification */}
          <div className={`bs-verification ${balanceSheetData.verification.is_balanced ? 'balanced' : 'unbalanced'}`}>
            {balanceSheetData.verification.is_balanced ? (
              <>
                <span className="verification-icon">✅</span>
                <span>Balance Sheet is Balanced</span>
              </>
            ) : (
              <>
                <span className="verification-icon">⚠️</span>
                <span>Balance Sheet is NOT Balanced (Difference: {formatCurrency(balanceSheetData.verification.difference)})</span>
              </>
            )}
          </div>

          {/* Summary Cards */}
          <div className="bs-summary">
            <div className="summary-card">
              <span className="summary-label">Total Assets</span>
              <span className="summary-value">{formatCurrency(balanceSheetData.assets.total)}</span>
            </div>
            <div className="summary-card">
              <span className="summary-label">Total Liabilities</span>
              <span className="summary-value">{formatCurrency(balanceSheetData.liabilities.total)}</span>
            </div>
            <div className="summary-card">
              <span className="summary-label">Total Equity</span>
              <span className="summary-value profit-positive">{formatCurrency(balanceSheetData.equity.total_equity)}</span>
            </div>
            <div className="summary-card highlight">
              <span className="summary-label">Net Worth</span>
              <span className="summary-value">{formatCurrency(balanceSheetData.equity.total_equity)}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="bs-no-data">
          <span className="no-data-icon">📭</span>
          <p>No data available. Please generate the report.</p>
        </div>
      )}
    </div>
  );
};

export default BalanceSheet;