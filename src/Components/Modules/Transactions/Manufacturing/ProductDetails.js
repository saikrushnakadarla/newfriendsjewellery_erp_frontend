import React, { useEffect } from "react";
import { Col, Row, Button, Dropdown, DropdownButton } from "react-bootstrap";
import InputField from "./../../Transactions/SalesForm/InputfieldSales";
import { FaTrash, FaCamera, FaUpload } from "react-icons/fa";
import Webcam from "react-webcam";

// Worker totals: Net Wt = Gross - Stone, Charges = rate x net weight (or x qty)
export const calcWorkerCharges = (f) => {
  const gross = parseFloat(f.gross_weight) || 0;
  const stone = parseFloat(f.stone_weight) || 0;
  const net = Math.max(0, gross - stone);
  const mcOn = f.mc_on === "Per Piece" ? "Per Piece" : "Per Gram";
  const rate = parseFloat(f.mc_per_gram) || 0;
  const qty = parseFloat(f.qty) || 1;
  const total = mcOn === "Per Gram" ? rate * net : rate * qty;
  return { net: net.toFixed(3), mcOn, total: total.toFixed(2) };
};

const ProductDetails = ({
  handleAdd, handleUpdate, isEditing, formData, data, handleChange,
  handleImageChange, fileInputRef, clearImage, captureImage, setShowWebcam,
  showWebcam, webcamRef, setShowOptions, showOptions, handleBarcodeChange,
  products, categoryOptions, subcategoryOptions, designOptions, purityOptions,
  metaltypeOptions, isQtyEditable, isManufacturing = false,
}) => {
  const isByFixed = formData.pricing === "By fixed";

  const defaultBarcode = formData.category
    ? products.find((p) => p.product_name === formData.category)?.rbarcode || ""
    : "";

  const barcodeOptions = [
    ...products
      .filter((p) => (formData.category ? p.product_name === formData.category : true))
      .map((p) => ({ value: p.rbarcode, label: p.rbarcode })),
    ...data
      .filter((t) => (formData.category ? t.category === formData.category : true))
      .map((t) => ({ value: t.PCode_BarCode, label: t.PCode_BarCode })),
  ];

  if (defaultBarcode && !barcodeOptions.some((o) => o.value === defaultBarcode)) {
    barcodeOptions.unshift({ value: defaultBarcode, label: defaultBarcode });
  }

  useEffect(() => {
    if (!formData.code && defaultBarcode) {
      handleBarcodeChange(defaultBarcode);
    }
  }, [formData.category, defaultBarcode]);

  const field = (md, label, name, extra = {}) => (
    <Col xs={12} md={md}>
      <InputField
        label={label}
        name={name}
        value={formData[name] || ""}
        onChange={handleChange}
        {...extra}
      />
    </Col>
  );

  const addButton = (
    <Col xs={12} md={1}>
      <Button
        onClick={isEditing ? handleUpdate : handleAdd}
        style={{
          backgroundColor: "#a36e29", borderColor: "#a36e29", padding: "4px 7px",
          marginTop: "3px", marginLeft: "-1px", fontSize: "13px",
        }}
      >
        {isEditing ? "Update" : "Add"}
      </Button>
    </Col>
  );

  const barcodeField = (md, label) => (
    <Col xs={12} md={md}>
      <InputField
        label={label}
        name="code"
        type="select"
        value={formData.code || defaultBarcode}
        onChange={(e) => handleBarcodeChange(e.target.value)}
        options={barcodeOptions}
        autoFocus
      />
    </Col>
  );

  const imagePicker = (
    <Col xs={12} md={2}>
      <DropdownButton
        id="dropdown-basic-button"
        title="Choose / Capture Image"
        variant="primary"
        size="sm"
        onClick={() => setShowOptions(!showOptions)}
      >
        {showOptions && (
          <>
            <Dropdown.Item onClick={() => fileInputRef.current && fileInputRef.current.click()}>
              <FaUpload /> Choose Image
            </Dropdown.Item>
            <Dropdown.Item onClick={() => setShowWebcam(true)}>
              <FaCamera /> Capture Image
            </Dropdown.Item>
          </>
        )}
      </DropdownButton>

      <input
        type="file"
        name="image"
        accept="image/*"
        ref={fileInputRef}
        style={{ display: "none" }}
        onChange={handleImageChange}
      />

      {showWebcam && (
        <div>
          <Webcam audio={false} ref={webcamRef} screenshotFormat="image/jpeg" width={150} height={150} />
          <Button variant="success" size="sm" onClick={captureImage} style={{ marginRight: "5px" }}>
            Capture
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setShowWebcam(false)}>
            Cancel
          </Button>
        </div>
      )}

      {formData.imagePreview && (
        <div style={{ position: "relative", display: "inline-block", marginTop: "10px" }}>
          <img
            src={formData.imagePreview}
            alt="Selected"
            style={{ width: "100px", height: "100px", borderRadius: "8px" }}
          />
          <button
            type="button"
            onClick={clearImage}
            style={{
              position: "absolute", top: "5px", right: "5px", background: "transparent",
              border: "none", color: "red", fontSize: "16px", cursor: "pointer", zIndex: 10,
            }}
          >
            <FaTrash />
          </button>
        </div>
      )}
    </Col>
  );

  const withCurrent = (list, current) => [
    ...list.map((x) => ({ value: x, label: x })),
    ...(current && !list.includes(current) ? [{ value: current, label: current }] : []),
  ];

  // ---------------- Manufacturing layout ----------------
  if (isManufacturing) {
    const calc = calcWorkerCharges(formData);

    return (
      <Col>
        <h6 className="mb-2">Material Given to Worker</h6>
        <Row>
          {field(2, "Category", "category", { type: "select", options: categoryOptions })}
          {barcodeField(2, "Barcode")}
          {/* {field(2, "Item Name", "product_name", {
            type: "select", options: subcategoryOptions, allowCustomInput: true,
          })} */} 

          {field(2, "Item Name", "product_name")}
          {field(2, "Purity", "purity", { type: "select", options: purityOptions })}
          {field(2, "Gross Wt (Given)", "gross_weight")}
          {field(1, "Stone Wt", "stone_weight")}
          {field(1, "Net Wt", "weight_bw", { value: calc.net, readOnly: true })}
        </Row>

        <h6 className="mb-2 mt-2">Item Details</h6>
        <Row>
          {field(2, "Item Name", "item_name")}
          {field(2, "Design Name", "design_name", { type: "select", options: designOptions })}
          {field(2, "Estimated Wt", "estimated_weight")}
          {field(1, "Qty", "qty")}
          {field(1, "Size", "size")}
          {field(2, "Delivery Date", "delivery_date", { type: "date" })}
          {field(2, "Remarks", "remarks")}
        </Row>

        <h6 className="mb-2 mt-2">Worker Charges</h6>
        <Row>
          {field(2, "Charges On", "mc_on", {
            type: "select",
            value: calc.mcOn,
            options: withCurrent(["Per Gram", "Per Piece"]),
          })}
          {field(2, calc.mcOn === "Per Gram" ? "Rate / Gram" : "Rate / Piece", "mc_per_gram")}
          {field(2, "Total Charges", "total_price", { value: calc.total, readOnly: true })}
          {imagePicker}
          {addButton}
        </Row>
      </Col>
    );
  }

  // ---------------- Orders layout (same as before) ----------------
  return (
    <Col>
      <Row>
        {field(2, "Category", "category", { type: "select", options: categoryOptions })}
        {barcodeField(2, "BarCode/Rbarcode")}
        {field(2, "Metal Type", "metal_type", { type: "select", options: metaltypeOptions })}
        {field(2, "Sub Category", "product_name", { type: "select", options: subcategoryOptions })}
        {field(2, "Product Design Name", "design_name", { type: "select", options: designOptions })}
        {field(2, "Pricing", "pricing", {
          type: "select",
          options: withCurrent(["By Weight", "By fixed"], formData.pricing),
        })}

        {isByFixed ? (
          <>
            {field(1, "Piece Cost", "pieace_cost")}
            {field(1, "Amount", "rate_amt", { value: formData.rate_amt || "0.00" })}
            {field(1, "Qty", "qty", { readOnly: !isQtyEditable })}
            {field(1, "Tax%", "tax_percent")}
            {field(1, "Tax Amt", "tax_amt", { value: formData.tax_amt || "0.00", readOnly: true })}
            {field(1, "Total Price", "total_price", { value: formData.total_price || "0.00", readOnly: true })}
            {field(2, "Remarks", "remarks")}
            {imagePicker}
          </>
        ) : (
          <>
            {field(2, "Purity", "purity", { type: "select", options: purityOptions })}
            {field(1, "Gross Wt", "gross_weight")}
            {field(1, "Stone Wt", "stone_weight")}
            {field(1, "St Price", "stone_price")}
            {field(1, "Weight BW", "weight_bw", { readOnly: true })}
            {field(2, "Wastage On", "va_on", {
              type: "select",
              options: withCurrent(["Gross Weight", "Weight BW"], formData.va_on),
            })}
            {field(1, "Wastage%", "va_percent", { value: formData.va_percent || "0" })}
            {field(1, "W.Wt", "wastage_weight", { value: formData.wastage_weight || "0.00", readOnly: true })}
            {field(2, "Total Weight AW", "total_weight_av", { readOnly: true })}
            {field(1, "Size", "size")}
            {field(1, "Rate", "rate")}
            {field(1, "Amount", "rate_amt", { value: formData.rate_amt || "0.00" })}
            {field(2, "MC On", "mc_on", {
              type: "select",
              options: withCurrent(["MC / Gram", "MC / Piece", "MC %"], formData.mc_on),
            })}
            {field(1, formData.mc_on === "MC %" ? "MC %" : "MC/Gm", "mc_per_gram", {
              readOnly: formData.mc_on === "MC / Piece",
            })}
            {field(1, "Total MC", "making_charges", { readOnly: formData.mc_on === "MC / Gram" })}
            {field(1, "HM Charge", "hm_charges", { value: formData.hm_charges || "0.00" })}
            {field(1, "Tax%", "tax_percent")}
            {field(1, "Tax Amt", "tax_amt", { value: formData.tax_amt || "0.00", readOnly: true })}
            {field(2, "Total Price", "total_price", { value: formData.total_price || "0.00", readOnly: true })}
            {field(2, "Remarks", "remarks")}
            {imagePicker}
          </>
        )}
        {addButton}
      </Row>
    </Col>
  );
};

export default ProductDetails;