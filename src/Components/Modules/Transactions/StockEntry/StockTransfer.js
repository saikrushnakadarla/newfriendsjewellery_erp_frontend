import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { Button, Table, Form, Row, Col } from "react-bootstrap";

import baseURL from "../../../../Url/NodeBaseURL";
import baseURL6 from "../../../../Url/NodeBaseURL6";

const StockTransfer = () => {
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [transferring, setTransferring] = useState(false);

  const fetchItems = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${baseURL}/get/opening-tags-entry`);
      const available = (response.data.result || []).filter(
        (item) => item.Status === "Available"
      );
      setItems(available);
    } catch (error) {
      console.error("Stock fetching error:", error);
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return items;
    return items.filter((item) =>
      [item.PCode_BarCode, item.category, item.sub_category, item.design_master].some(
        (v) => String(v || "").toLowerCase().includes(query)
      )
    );
  }, [items, search]);

  const toggleOne = (id) =>
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]
    );

  const allFilteredSelected =
    filtered.length > 0 &&
    filtered.every((i) => selectedIds.includes(i.opentag_id));

  const toggleAll = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) =>
        prev.filter((id) => !filtered.some((i) => i.opentag_id === id))
      );
    } else {
      setSelectedIds((prev) => [
        ...new Set([...prev, ...filtered.map((i) => i.opentag_id)]),
      ]);
    }
  };

  // Keeps the original barcode and all stock details
  const buildPayload = (item) => {
    const { opentag_id, added_at, ...payload } = item;
    return { ...payload, Status: "Available" };
  };

  // Copy barcode PDF so /invoices/GRC004.pdf also works in the other branch
  const copyInvoicePdf = async (code) => {
    try {
      const res = await axios.get(`${baseURL}/invoices/${code}.pdf`, {
        responseType: "blob",
      });
      const fd = new FormData();
      fd.append("invoice", res.data, `${code}.pdf`);
      await axios.post(`${baseURL6}/upload-invoice`, fd);
    } catch (e) {
      console.warn("Invoice PDF copy failed for", code, e); // non-fatal
    }
  };

  const handleTransfer = async () => {
    if (!selectedIds.length) {
      alert("Please select at least one stock item.");
      return;
    }

    const selectedItems = items.filter((i) => selectedIds.includes(i.opentag_id));

    if (selectedItems.length !== selectedIds.length) {
      alert("Some selected items are no longer available. Refresh stock.");
      await fetchItems();
      return;
    }

    const confirmed = window.confirm(
      `Transfer ${selectedItems.length} item(s) to the other branch?\n\n` +
        selectedItems.map((i) => i.PCode_BarCode).join(", ")
    );
    if (!confirmed) return;

    setTransferring(true);

    const successful = [];
    const failed = [];

    // Sequential on purpose
    for (const item of selectedItems) {
      // STEP 1: add to destination first (same barcode)
      let newId;
      try {
        const res = await axios.post(
          `${baseURL6}/post/stock-transfer-opening-tags-entry`,
          buildPayload(item),
          { headers: { "Content-Type": "application/json" } }
        );
        newId = res.data.insertId;
      } catch (error) {
        console.error(
          "Add failed:",
          item.PCode_BarCode,
          error.response?.data || error.message
        );
        failed.push({
          barcode: item.PCode_BarCode,
          message:
            error.response?.data?.message || "Could not add to other branch",
        });
        continue; // source is NOT deleted
      }

      // STEP 2: copy barcode PDF
      await copyInvoicePdf(item.PCode_BarCode);

      // STEP 3: delete from source only after destination success
      try {
        await axios.delete(
          `${baseURL}/transfer-out/opening-tags-entry/${item.opentag_id}`
        );
        successful.push(item.PCode_BarCode);
      } catch (error) {
        console.error(
          "Delete failed:",
          item.PCode_BarCode,
          error.response?.data || error.message
        );
        // roll back destination so the item is not in both branches
        try {
          await axios.delete(
            `${baseURL6}/transfer-out/opening-tags-entry/${newId}`
          );
          failed.push({
            barcode: item.PCode_BarCode,
            message: "Could not delete from this branch; transfer rolled back",
          });
        } catch {
          failed.push({
            barcode: item.PCode_BarCode,
            message: "Added to other branch but NOT deleted here - fix manually",
          });
        }
      }
    }

    setSelectedIds([]);
    setTransferring(false);

    if (failed.length === 0) {
      alert(`${successful.length} item(s) transferred successfully.`);
    } else {
      alert(
        `Transferred: ${successful.length}\nFailed: ${failed.length}\n\n` +
          failed.map((f) => `${f.barcode}: ${f.message}`).join("\n")
      );
    }

      await fetchItems();

      if (successful.length > 0) {
        navigate("/stockEntryTable");
      }
  };

  const formatDate = (value) => {
    if (!value) return "";
    const d = new Date(value);
    return isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB");
  };

  return (
    <div className="main-container">
      <div className="stockentry-table-container">
        <Row className="mb-3 align-items-center">
          <Col>
            <h3>Stock Transfer</h3>
          </Col>
          <Col className="text-end">
            <Button
              variant="secondary"
              onClick={() => navigate("/stockEntryTable")}
            >
              Back
            </Button>
          </Col>
        </Row>

        <Row className="mb-3 align-items-center">
          <Col md={4}>
            <Form.Control
              placeholder="Search barcode, category, design..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Col>
          <Col className="d-flex justify-content-end align-items-center gap-3">
            <strong>Selected: {selectedIds.length}</strong>
            <Button
              variant="success"
              disabled={transferring || selectedIds.length === 0}
              onClick={handleTransfer}
            >
              {transferring ? "Transferring..." : "Transfer to Other Branch"}
            </Button>
          </Col>
        </Row>

        {loading ? (
          <div className="text-center p-4">Loading stock...</div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <Table
              bordered
              hover
              style={{ whiteSpace: "nowrap", fontSize: "14px" }}
            >
              <thead>
                <tr>
                  <th>
                    <Form.Check
                      checked={allFilteredSelected}
                      onChange={toggleAll}
                    />
                  </th>
                  <th>S No.</th>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Sub Category</th>
                  <th>Design</th>
                  <th>Barcode</th>
                  <th>Gross Wt</th>
                  <th>Net Wt</th>
                  <th>MC</th>
                  <th>Rate</th>
                  <th>Total Amt</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length > 0 ? (
                  filtered.map((item, index) => (
                    <tr key={item.opentag_id}>
                      <td>
                        <Form.Check
                          checked={selectedIds.includes(item.opentag_id)}
                          onChange={() => toggleOne(item.opentag_id)}
                        />
                      </td>
                      <td>{index + 1}</td>
                      <td>{formatDate(item.date)}</td>
                      <td>{item.category}</td>
                      <td>{item.sub_category}</td>
                      <td>{item.design_master}</td>
                      <td>
                        <strong>{item.PCode_BarCode}</strong>
                      </td>
                      <td>{item.Gross_Weight}</td>
                      <td>{item.TotalWeight_AW}</td>
                      <td>{item.Making_Charges}</td>
                      <td>{item.rate}</td>
                      <td>{item.total_price}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="12" className="text-center">
                      No available stock found.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
};

export default StockTransfer;