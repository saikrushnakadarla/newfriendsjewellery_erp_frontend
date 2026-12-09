import React, { useEffect, useState, useMemo } from "react";
import axios from "axios";
import DataTable from "../../../Pages/InputField/TableLayout";
import baseURL from "../../../../Url/NodeBaseURL4";

const BRANCH_NAME = "Branch 2";

const BranchSales2 = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const formatDate = (v) => {
    if (!v) return "";
    const d = new Date(v);
    return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
  };

  useEffect(() => {
    axios
      .get(`${baseURL}/get-unique-repair-details`)
      .then((res) => {
        const filtered = (res.data || []).filter(
          (i) =>
            i.transaction_status === "Sales" ||
            i.transaction_status === "ConvertedInvoice" ||
            i.transaction_status === "ConvertedRepairInvoice"
        );
        setData(filtered);
      })
      .catch((e) => {
        console.error("Error fetching sales:", e);
        setError("Unable to load data from this branch.");
      })
      .finally(() => setLoading(false));
  }, []);

  const columns = useMemo(
    () => [
      { Header: "SI", Cell: ({ row }) => row.index + 1 },
      { Header: "Date", accessor: "date", Cell: ({ value }) => formatDate(value) },
      { Header: "Mobile", accessor: "mobile" },
      { Header: "Account", accessor: "account_name" },
      { Header: "Invoice No", accessor: "invoice_number" },
      { Header: "Order No", accessor: "order_number" },
      { Header: "Old Amt", accessor: "old_exchange_amt", Cell: ({ value }) => value || 0 },
      { Header: "Net Amt", accessor: "net_amount", Cell: ({ value }) => value || 0 },
      { Header: "Advance Receipt Amt", accessor: "advance_receipt_amt", Cell: ({ value }) => value || 0 },
      { Header: "Net Payable Amt", accessor: "net_bill_amount", Cell: ({ value }) => value || 0 },
      {
        Header: "Paid Amt",
        accessor: "paid_amt",
        Cell: ({ row }) =>
          ((Number(row.original.paid_amt) || 0) + (Number(row.original.receipts_amt) || 0)).toFixed(2),
      },
      {
        Header: "Bal Amt",
        accessor: "bal_amt",
        Cell: ({ row }) => {
          const bal = Number(row.original.bal_amt) || 0;
          const after = Number(row.original.bal_after_receipts) || 0;
          const rec = Number(row.original.receipts_amt) || 0;
          const final = bal === rec ? after || 0 : after ? after : bal || 0;
          return final.toFixed(2);
        },
      },
    ],
    []
  );

  return (
    <div className="main-container">
      <div className="sales-table-container">
        <h3 className="mb-3">{BRANCH_NAME} - Sales</h3>
        {loading ? (
          <p>Loading...</p>
        ) : error ? (
          <p style={{ color: "red" }}>{error}</p>
        ) : (
          <DataTable columns={columns} data={[...data].reverse()} />
        )}
      </div>
    </div>
  );
};

export default BranchSales2;