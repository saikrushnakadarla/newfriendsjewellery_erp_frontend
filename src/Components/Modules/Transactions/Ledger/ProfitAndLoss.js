import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './ProfitAndLoss.css';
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

const getDefaultDateRange = () => {
  const today = new Date();
  const startYear = today.getMonth() < 3 ? today.getFullYear() - 1 : today.getFullYear();
  return {
    start_date: `${startYear}-04-01`,
    end_date: toInputDate(today)
  };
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

const ProfitAndLoss = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [profitLossData, setProfitLossData] = useState(null);
  const [dateRange, setDateRange] = useState({
    start_date: '',
    end_date: ''
  });

  const todayStr = toInputDate(new Date());

  // Fetch Profit & Loss data
  const fetchProfitAndLoss = async (
    startDate = dateRange.start_date,
    endDate = dateRange.end_date
  ) => {
    if (!startDate || !endDate) {
      setError('Please select both start and end dates');
      return;
    }

    if (startDate > endDate) {
      setError('Start date cannot be after end date');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await axios.get(`${baseURL}/ledger/profit-loss`, {
        params: {
          start_date: startDate,
          end_date: endDate
        }
      });

      console.log('Profit & Loss Response:', response.data);

      if (response.data.success) {
        setProfitLossData(response.data);
      } else {
        setProfitLossData(null);
        setError(response.data.message || 'Failed to fetch Profit & Loss data');
      }
    } catch (err) {
      console.error('Error fetching Profit & Loss:', err);
      setProfitLossData(null);
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          'Failed to fetch Profit & Loss data'
      );
    } finally {
      setLoading(false);
    }
  };

  // Handle date change (only valid picker values; keeps start <= end)
  const handleDateChange = (e) => {
    const { name, value } = e.target;

    // Ignore empty / out-of-range values (e.g. year 0202)
    if (!value || value < MIN_DATE || value > todayStr) return;

    setError(null);

    setDateRange((prev) => {
      const next = { ...prev, [name]: value };

      if (next.start_date && next.end_date && next.start_date > next.end_date) {
        if (name === 'start_date') {
          next.end_date = value;
        } else {
          next.start_date = value;
        }
      }
      return next;
    });
  };

  const formatCurrency = (amount) => {
    if (amount === null || amount === undefined || isNaN(amount)) return '₹0.00';
    return `₹${Number(amount).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  };

  // Financial year based on the selected start date
  const getFinancialYear = () => {
    const base = parseLocalDate(dateRange.start_date) || new Date();
    const year = base.getFullYear();
    const month = base.getMonth();
    return month >= 3 ? `${year}-${year + 1}` : `${year - 1}-${year}`;
  };

  // Set default range AND fetch once on mount
  useEffect(() => {
    const defaults = getDefaultDateRange();
    setDateRange(defaults);
    fetchProfitAndLoss(defaults.start_date, defaults.end_date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePrint = () => {
    window.print();
  };

  const periodStart = profitLossData?.period?.start_date || dateRange.start_date;
  const periodEnd = profitLossData?.period?.end_date || dateRange.end_date;

  return (
    <div className="pl-container">
      <div className="pl-header">
        <div className="pl-header-top">
          <h2>📊 Profit & Loss Statement</h2>
          <div className="pl-header-actions">
            <button
              onClick={() => fetchProfitAndLoss()}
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
        <div className="pl-controls">
          <div className="date-range">
            <div className="date-group">
              <label>From:</label>
              <input
                type="date"
                name="start_date"
                value={dateRange.start_date}
                onChange={handleDateChange}
                onKeyDown={blockTyping}
                onPaste={(e) => e.preventDefault()}
                onDrop={(e) => e.preventDefault()}
                onClick={openPicker}
                onFocus={openPicker}
                min={MIN_DATE}
                max={dateRange.end_date || todayStr}
                className="date-input"
                style={{ cursor: 'pointer' }}
              />
            </div>
            <div className="date-group">
              <label>To:</label>
              <input
                type="date"
                name="end_date"
                value={dateRange.end_date}
                onChange={handleDateChange}
                onKeyDown={blockTyping}
                onPaste={(e) => e.preventDefault()}
                onDrop={(e) => e.preventDefault()}
                onClick={openPicker}
                onFocus={openPicker}
                min={dateRange.start_date || MIN_DATE}
                max={todayStr}
                className="date-input"
                style={{ cursor: 'pointer' }}
              />
            </div>
            <button
              onClick={() => fetchProfitAndLoss()}
              className="btn-generate"
              disabled={loading}
            >
              {loading ? '⏳ Generating...' : '📈 Generate'}
            </button>
          </div>
          <div className="financial-year">
            <span className="fy-label">Financial Year:</span>
            <span className="fy-value">{getFinancialYear()}</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="pl-error">
          <span className="error-icon">❌</span>
          {error}
        </div>
      )}

      {loading ? (
        <div className="pl-loading">
          <div className="loader"></div>
          <p>Generating Profit & Loss statement...</p>
        </div>
      ) : profitLossData ? (
        <div className="pl-content" id="print-area">
          <div className="pl-report-header">
            <h3>Profit & Loss Statement</h3>
            <p className="pl-period">
              For the period from {formatDisplayDate(periodStart)} to{' '}
              {formatDisplayDate(periodEnd)}
            </p>
          </div>

          {/* ==================== 1. SALES REVENUE ==================== */}
          <div className="pl-section">
            <h4 className="section-title income-title">Sales Revenue</h4>
            <table className="pl-table">
              <tbody>
                <tr>
                  <td className="item-name">Sales Revenue</td>
                  <td className="item-amount">
                    {formatCurrency(profitLossData.sales_revenue || profitLossData.income?.total || 0)}
                  </td>
                </tr>
                <tr className="total-row">
                  <td className="total-label"><strong>Total Sales Revenue</strong></td>
                  <td className="total-amount">
                    <strong>{formatCurrency(profitLossData.sales_revenue || profitLossData.income?.total || 0)}</strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* ==================== 2. COST OF GOODS SOLD ==================== */}
          <div className="pl-section">
            <h4 className="section-title cogs-title">Cost of Goods Sold</h4>
            <table className="pl-table">
              <tbody>
                <tr>
                  <td className="item-name">
                    Opening Stock
                    {profitLossData.cogs_breakdown?.opening_stock_count > 0 && (
                      <span style={{ fontSize: '11px', color: '#888', marginLeft: '6px' }}>
                        ({profitLossData.cogs_breakdown.opening_stock_count} tags)
                      </span>
                    )}
                  </td>
                  <td className="item-amount">
                    {formatCurrency(profitLossData.cogs_breakdown?.opening_stock || 0)}
                  </td>
                </tr>
                <tr>
                  <td className="item-name">
                    + Purchases
                    {profitLossData.cogs_breakdown?.purchases_count > 0 && (
                      <span style={{ fontSize: '11px', color: '#888', marginLeft: '6px' }}>
                        ({profitLossData.cogs_breakdown.purchases_count} tags)
                      </span>
                    )}
                  </td>
                  <td className="item-amount">
                    {formatCurrency(profitLossData.cogs_breakdown?.purchases || 0)}
                  </td>
                </tr>
                <tr>
                  <td className="item-name">
                    - Closing Stock
                    {profitLossData.cogs_breakdown?.closing_stock_count > 0 && (
                      <span style={{ fontSize: '11px', color: '#888', marginLeft: '6px' }}>
                        ({profitLossData.cogs_breakdown.closing_stock_count} tags)
                      </span>
                    )}
                  </td>
                  <td className="item-amount">
                    ({formatCurrency(profitLossData.cogs_breakdown?.closing_stock || 0)})
                  </td>
                </tr>
                <tr className="total-row">
                  <td className="total-label"><strong>Cost of Goods Sold</strong></td>
                  <td className="total-amount">
                    <strong>{formatCurrency(profitLossData.cost_of_goods_sold || 0)}</strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* ==================== 3. GROSS PROFIT ==================== */}
          <div className="pl-section highlight-section">
            <h4 className="section-title gross-title">Gross Profit</h4>
            <table className="pl-table">
              <tbody>
                <tr className="gross-profit-row">
                  <td className="total-label">
                    <strong>Gross Profit (Sales Revenue − COGS)</strong>
                  </td>
                  <td className={`total-amount ${(profitLossData.gross_profit || 0) >= 0 ? 'profit-positive' : 'profit-negative'}`}>
                    <strong>{formatCurrency(profitLossData.gross_profit || 0)}</strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* ==================== 4. OPERATING EXPENSES ==================== */}
          <div className="pl-section">
            <h4 className="section-title expense-title">Operating Expenses</h4>
            <table className="pl-table">
              <tbody>
                {profitLossData.expenses?.details && profitLossData.expenses.details.length > 0 ? (
                  profitLossData.expenses.details.map((item, index) => (
                    <tr key={index}>
                      <td className="item-name">{item.account_name}</td>
                      <td className="item-amount">{formatCurrency(item.amount)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="item-name">No Operating Expenses recorded</td>
                    <td className="item-amount">₹0.00</td>
                  </tr>
                )}
                <tr className="total-row">
                  <td className="total-label"><strong>Total Operating Expenses</strong></td>
                  <td className="total-amount">
                    <strong>{formatCurrency(profitLossData.expenses?.total || 0)}</strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* ==================== 5. NET PROFIT / LOSS ==================== */}
          <div className="pl-section net-profit-section">
            <h4 className="section-title net-title">Net Profit / Loss</h4>
            <table className="pl-table">
              <tbody>
                <tr className="net-result-row">
                  <td className="total-label">
                    <strong>
                      {profitLossData.net_profit >= 0 ? 'Net Profit' : 'Net Loss'}
                      {' '}(Gross Profit − Operating Expenses)
                    </strong>
                  </td>
                  <td className={`total-amount ${profitLossData.net_profit >= 0 ? 'profit-positive' : 'profit-negative'}`}>
                    <strong>{formatCurrency(Math.abs(profitLossData.net_profit || 0))}</strong>
                  </td>
                </tr>
                <tr>
                  <td className="item-name">Profit Percentage</td>
                  <td className={`item-amount ${profitLossData.profit_percentage >= 0 ? 'profit-positive' : 'profit-negative'}`}>
                    {profitLossData.profit_percentage || 0}%
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* ==================== 6. SUMMARY CARDS ==================== */}
          <div className="pl-summary">
            <div className="summary-card">
              <span className="summary-label">Sales Revenue</span>
              <span className="summary-value">
                {formatCurrency(profitLossData.sales_revenue || profitLossData.income?.total || 0)}
              </span>
            </div>
            <div className="summary-card">
              <span className="summary-label">Cost of Goods Sold</span>
              <span className="summary-value">
                {formatCurrency(profitLossData.cost_of_goods_sold || 0)}
              </span>
            </div>
            <div className="summary-card">
              <span className="summary-label">Gross Profit</span>
              <span className={`summary-value ${(profitLossData.gross_profit || 0) >= 0 ? 'profit-positive' : 'profit-negative'}`}>
                {formatCurrency(profitLossData.gross_profit || 0)}
              </span>
            </div>
            <div className="summary-card">
              <span className="summary-label">Operating Expenses</span>
              <span className="summary-value">
                {formatCurrency(profitLossData.expenses?.total || 0)}
              </span>
            </div>
            <div className="summary-card highlight">
              <span className="summary-label">
                Net {profitLossData.net_profit >= 0 ? 'Profit' : 'Loss'}
              </span>
              <span className={`summary-value ${profitLossData.net_profit >= 0 ? 'profit-positive' : 'profit-negative'}`}>
                {formatCurrency(Math.abs(profitLossData.net_profit || 0))}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="pl-no-data">
          <span className="no-data-icon">📭</span>
          <p>No data available. Please generate the report.</p>
        </div>
      )}
    </div>
  );
};

export default ProfitAndLoss;