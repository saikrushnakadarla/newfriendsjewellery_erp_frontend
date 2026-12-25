import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Modal } from "react-bootstrap";
import axios from "axios";
import Swal from "sweetalert2";
import baseURL from "../../../../Url/NodeBaseURL";
import TagEntry from "../Purchase/TagEntry"; // check this path

const num = (v) => Number(v) || 0;

const ManufacturingTagEntry = ({ row, onClose }) => {
  const [products, setProducts] = useState([]);
  const [category, setCategory] = useState("");

  useEffect(() => {
    axios
      .get(`${baseURL}/get/products`)
      .then((res) => setProducts(res.data || []))
      .catch(() => Swal.fire("Error", "Failed to load categories.", "error"));
  }, []);

  // Received from workshop, minus what is already tagged for this order
  const getBalance = useCallback(async () => {
    const [details, tagRes] = await Promise.all([
      axios.get(`${baseURL}/get-manufacturing-details/${row.order_number}`),
      fetch(`${baseURL}/get/opening-tags-entry`).then((r) => r.json()),
    ]);
    const received = (details.data.repeatedData || []).filter(
      (i) => i.receiving_item_wt !== null && i.receiving_item_wt !== undefined
    );
    const tagged = (tagRes.result || []).filter(
      (t) => t.invoice === row.order_number && t.Source === "Manufacturing"
    );
    const pieces = received.reduce((s, i) => s + (num(i.qty) || 1), 0);
    const weight =
      received.reduce((s, i) => s + num(i.receiving_item_wt), 0) -
      tagged.reduce((s, t) => s + num(t.Gross_Weight), 0);
    return { pcs: pieces - tagged.length, weight: Number(weight.toFixed(3)) };
  }, [row.order_number]);

  // Memoised so TagEntry does not reload on every render
  const selectedProduct = useMemo(() => {
    const p = products.find((x) => x.product_name === category);
    return {
      product_id: p?.product_id ?? null,
      tag_id: null,
      account_name: row.worker_name || row.account_name || "",
      invoice: row.order_number,
      category: p?.product_name || "",
      metal_type: p?.Category || "",
      design_name: p?.design_master || "",
      Pricing: "By Weight",
      source: "Manufacturing",
      getBalance,
      categoryOptions: products.map((x) => ({
        value: x.product_name,
        label: x.product_name,
      })),
      onCategoryChange: setCategory,
    };
  }, [products, category, row, getBalance]);

  return (
    <Modal
      show
      onHide={onClose}
      size="lg"
      backdrop="static"
      keyboard={false}
      dialogClassName="custom-tagentrymodal-width"
    >
      <Modal.Header closeButton>
        <Modal.Title>Tag Entry - {row.order_number}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {/* key: the form reloads for the chosen category */}
        <TagEntry
          key={category || "none"}
          handleCloseTagModal={onClose}
          selectedProduct={selectedProduct}
        />
      </Modal.Body>
    </Modal>
  );
};

export default ManufacturingTagEntry;