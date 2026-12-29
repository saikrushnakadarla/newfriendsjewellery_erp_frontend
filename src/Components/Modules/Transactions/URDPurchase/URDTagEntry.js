import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Modal } from "react-bootstrap";
import axios from "axios";
import Swal from "sweetalert2";
import baseURL from "../../../../Url/NodeBaseURL";
import TagEntry from "../Purchase/TagEntry"; // same TagEntry used by ManufacturingTagEntry

const num = (v) => Number(v) || 0;

// ✅ Single source of truth for the Source value used by URD tags
export const URD_SOURCE = "URD Purchase";

const URDTagEntry = ({ row, onClose }) => {
  const [products, setProducts] = useState([]);
  const [category, setCategory] = useState("");
  const [existingTags, setExistingTags] = useState([]);
  const [loadingTags, setLoadingTags] = useState(true);

  useEffect(() => {
    axios
      .get(`${baseURL}/get/products`)
      .then((res) => setProducts(res.data || []))
      .catch(() => Swal.fire("Error", "Failed to load categories.", "error"));
  }, []);

  // ✅ Load existing tags for THIS URD purchase so TagEntry can display them
  const loadExistingTags = useCallback(async () => {
    setLoadingTags(true);
    try {
      const res = await fetch(`${baseURL}/get/opening-tags-entry`);
      const json = await res.json();
      const list = json.result || [];
      const mine = list.filter(
        (t) =>
          t.invoice === row.urdpurchase_number && t.Source === URD_SOURCE
      );
      setExistingTags(mine);
    } catch (error) {
      console.error("Error loading existing URD tags:", error);
      setExistingTags([]);
    } finally {
      setLoadingTags(false);
    }
  }, [row.urdpurchase_number]);

  useEffect(() => {
    loadExistingTags();
  }, [loadExistingTags]);

  // Balance = purchase net weight (eqt_wt) minus already-tagged weight
  const getBalance = useCallback(async () => {
    try {
      const tagRes = await fetch(`${baseURL}/get/opening-tags-entry`).then(
        (r) => r.json()
      );
      const tagged = (tagRes.result || []).filter(
        (t) => t.invoice === row.urdpurchase_number && t.Source === URD_SOURCE
      );
      const taggedWeight = tagged.reduce((s, t) => s + num(t.Gross_Weight), 0);
      const totalWeight = num(row.eqt_wt);
      const weight = Number((totalWeight - taggedWeight).toFixed(3));
      const pcs = Math.max(0, 1 - tagged.length);
      return { pcs, weight };
    } catch (error) {
      console.error("Error computing URD tag balance:", error);
      return { pcs: 0, weight: 0 };
    }
  }, [row.urdpurchase_number, row.eqt_wt]);

  // Memoised so TagEntry does not reload on every render
  const selectedProduct = useMemo(() => {
    const p = products.find((x) => x.product_name === category);
    return {
      product_id: p?.product_id ?? null,
      tag_id: null,
      account_name: row.account_name || "",
      invoice: row.urdpurchase_number,
    //   invoice: row.urdpurchase_number,
      urdpurchase_id: row.urdpurchase_id,  
      category: p?.product_name || "",
      metal_type: p?.Category || row.metal || "",
      design_name: p?.design_master || "",
      Pricing: "By Weight",
      source: URD_SOURCE, // ✅ used by TagEntry when saving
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
        <Modal.Title>Tag Entry - {row.urdpurchase_number}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {loadingTags ? (
          <div className="text-center p-3">Loading existing tags…</div>
        ) : (
          <TagEntry
            key={category || "none"}
            handleCloseTagModal={onClose}
            selectedProduct={selectedProduct}
            // ✅ Pass existing URD tags into TagEntry so they render in its list
            initialTags={existingTags}
            // ✅ When TagEntry saves/updates a tag, refresh our local list
            onTagsUpdated={loadExistingTags}
          />
        )}
      </Modal.Body>
    </Modal>
  );
};

export default URDTagEntry;