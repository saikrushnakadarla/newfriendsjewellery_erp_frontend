import React, { useEffect, useState, useMemo } from "react";
import axios from "axios";
import DataTable from "../../../Pages/InputField/TableLayout";
import baseURL from "../../../../Url/NodeBaseURL6";

const BRANCH_NAME = "Branch 1";

const BranchPurchase1 = () => {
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
      .get(`${baseURL}/get-unique-purchase-details`)
      .then((res) => setData([...(res.data || [])].reverse()))
      .catch((e) => {
        console.error("Error fetching purchases:", e);
        setError("Unable to load data from this branch.");
      })
      .finally(() => setLoading(false));
  }, []);

  const columns = useMemo(
    () => [
      { Header: "Sr. No.", Cell: ({ row }) => row.index + 1 },
      { Header: "Date", accessor: "bill_date", Cell: ({ value }) => formatDate(value) },
      { Header: "Mobile Number", accessor: "mobile" },
      { Header: "Invoice No.", accessor: "invoice" },
      { Header: "Account Name", accessor: "account_name" },
      { Header: "Taxable Amt", accessor: "overall_taxableAmt" },
      { Header: "Tax Amt", accessor: "overall_taxAmt" },
      { Header: "HM Charges", accessor: "overall_hmCharges" },
      { Header: "Final Amount", accessor: "overall_netAmt" },
    ],
    []
  );

  return (
    <div className="main-container">
      <div className="sales-table-container">
        <h3 className="mb-3">{BRANCH_NAME} - Purchases</h3>
        {loading ? (
          <p>Loading...</p>
        ) : error ? (
          <p style={{ color: "red" }}>{error}</p>
        ) : (
          <DataTable columns={columns} data={data} />
        )}
      </div>
    </div>
  );
};

export default BranchPurchase1;