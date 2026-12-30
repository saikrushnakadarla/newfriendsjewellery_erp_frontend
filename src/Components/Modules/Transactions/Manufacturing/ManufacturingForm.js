import React, { useState, useEffect } from "react";
import { Container, Form } from "react-bootstrap";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import baseURL from "./../../../../Url/NodeBaseURL";

// Reused components and hooks from Orders.
import CustomerDetails from "./CustomerDetails";
import InvoiceDetails from "./InvoiceDetails";
import ProductDetails, { calcWorkerCharges } from "./ProductDetails";
import ProductTable from "./ProductTable";
import PaymentDetails from "./PaymentDetails";
import SalesFormSection from "./SalesForm3Section";
import useProductHandlers from "./hooks/useProductHandlers";
import useCalculations from "./hooks/useCalculations";
import "./../Sales/SalesForm.css";
import "../OrderSection/OrderForm.css";

const LS = {
  orderDetails: "mf_orderDetails",
  paymentDetails: "mf_paymentDetails",
  oldSalesData: "mf_oldSalesData",
  schemeSalesData: "mf_schemeSalesData",
};

const ALL_LS_KEYS = [
  LS.orderDetails,
  LS.paymentDetails,
  LS.oldSalesData,
  LS.schemeSalesData,
  "oldTableData",
  "schemeTableData",
  "discount",
];

const readLS = (key, fallback) => {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch {
    return fallback;
  }
};

const writeLS = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`Could not persist ${key}`, error);
  }
};

const emptyPayment = {
  cash_amount: 0,
  card_amt: 0,
  chq: "",
  chq_amt: 0,
  online: "",
  online_amt: 0,
};

// <input type="date"> only accepts yyyy-mm-dd.
const toInputDate = (d) => {
  if (!d) return "";
  const x = new Date(d);
  if (isNaN(x.getTime())) return String(d).slice(0, 10);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(
    x.getDate()
  ).padStart(2, "0")}`;
};

const toDataUrl = async (src) => {
  if (!src || typeof src !== "string" || src.startsWith("data:")) {
    return src || null;
  }

  if (src.startsWith("blob:")) {
    const response = await fetch(src);
    const blob = await response.blob();

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  return src;
};

const validateItem = (f) =>
  f.category && f.code && f.product_name && f.item_name &&
  parseFloat(f.gross_weight) > 0 &&
  parseFloat(f.estimated_weight) > 0;

const toManufacturingRow = (f, products) => {
  const calc = calcWorkerCharges(f);

  return {
    ...f,
    stone_weight: "", // not used in manufacturing
    qty: f.qty || 1,
    weight_bw: calc.net, // same as gross weight
    total_weight_av: calc.net,
    va_percent: 0,
    wastage_weight: 0,
    mc_on: calc.mcOn,
    making_charges: calc.total,
    total_price: calc.total,
    original_total_price: calc.total,
    rate: 0,
    rate_amt: 0,
    stone_price: 0,
    hm_charges: 0,
    tax_amt: 0,
    disscount: 0,
    disscount_percentage: 0,
    // A category barcode is not a tag, so drop any tag id left from an earlier selection
    opentag_id: products.some((p) => String(p.rbarcode) === String(f.code))
      ? ""
      : f.opentag_id,
  };
};

const ManufacturingForm = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // True when the form was opened from the table's Edit icon.
  const isEditMode = Boolean(
    location.state?.manufacturingData ||
      location.state?.orderDetails ||
      location.state?.order_number
  );

  const [customers, setCustomers] = useState([]);
  const [metal, setMetal] = useState("");
  const [selectedMobile, setSelectedMobile] = useState("");

  // When editing, never start from stale drafts: the restore effect fills these.
  const [oldSalesData, setOldSalesData] = useState(() =>
    isEditMode ? [] : readLS(LS.oldSalesData, [])
  );
  const [schemeSalesData, setSchemeSalesData] = useState(() =>
    isEditMode ? [] : readLS(LS.schemeSalesData, [])
  );

  const [orderDetails, setOrderDetails] = useState(() => {
    if (isEditMode) return [];
    const saved = readLS(LS.orderDetails, []);
    return Array.isArray(saved) ? saved : [];
  });

  const [paymentDetails, setPaymentDetails] = useState(() => ({
    ...emptyPayment,
    ...(isEditMode ? {} : readLS(LS.paymentDetails, {})),
  }));

  const {
    formData,
    setFormData,
    products,
    data,
    handleChange,
    handleBarcodeChange,
    categoryOptions,
    subcategoryOptions,
    designOptions,
    purityOptions,
    handleImageChange,
    fileInputRef,
    captureImage,
    setShowWebcam,
    showWebcam,
    webcamRef,
    setShowOptions,
    showOptions,
    advance_amt,
  } = useProductHandlers();

  useCalculations(formData, setFormData);

  const [uniqueInvoice, setUniqueInvoice] = useState([]);
  const [filteredInvoices, setFilteredInvoices] = useState([]);
  const [invoiceDetails, setInvoiceDetails] = useState(null);
  const [returnData, setReturnData] = useState({ invoice_number: "" });
  const [customerImage, setCustomerImage] = useState("");
  const [editIndex, setEditIndex] = useState(null);
  const [discount, setDiscount] = useState(0);

  const [oldTableData, setOldTableData] = useState(() =>
    isEditMode ? [] : readLS("oldTableData", [])
  );
  const [schemeTableData, setSchemeTableData] = useState(() =>
    isEditMode ? [] : readLS("schemeTableData", [])
  );

  const [advanceAmount, setAdvanceAmount] = useState(advance_amt || 0);

  const [selectedRows, setSelectedRows] = useState([]);
  const [isAllSelected, setIsAllSelected] = useState(false);

  const emptyCustomer = {
    customer_id: "",
    account_name: "",
    mobile: "",
    email: "",
    address1: "",
    address2: "",
    city: "",
    pincode: "",
    state: "",
    state_code: "",
    aadhar_card: "",
    gst_in: "",
    pan_card: "",
  };

  // Keep Manufacturing-specific browser storage synchronized.
  useEffect(() => writeLS(LS.orderDetails, orderDetails), [orderDetails]);
  useEffect(() => writeLS(LS.paymentDetails, paymentDetails), [paymentDetails]);
  useEffect(() => writeLS(LS.oldSalesData, oldSalesData), [oldSalesData]);
  useEffect(() => writeLS(LS.schemeSalesData, schemeSalesData), [schemeSalesData]);

  // Load workers (Employee Compensation).
  useEffect(() => {
    const fetchWorkers = async () => {
      try {
        const response = await fetch(`${baseURL}/get/account-details`);
        if (!response.ok) throw new Error("Failed to fetch workers");

        const result = await response.json();
        const workers = Array.isArray(result)
          ? result.filter((item) => item.account_group === "Employee Compensation")
          : [];

        setCustomers(workers);
      } catch (error) {
        console.error("Error fetching workers:", error);
      }
    };

    fetchWorkers();
  }, []);

  // Get the next Manufacturing number, but never replace the number while editing.
  useEffect(() => {
    if (isEditMode) return;

    const fetchLastNumber = async () => {
      try {
        const response = await axios.get(`${baseURL}/lastManufacturingNumber`);

        setFormData((prev) => ({
          ...prev,
          order_number:
            prev.order_number || response.data?.lastManufacturingNumber || "",
        }));
      } catch (error) {
        console.error("Error fetching manufacturing number:", error);
      }
    };

    fetchLastNumber();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Restore products and header data when opening an existing order.
  // Uses the data passed from the table, or fetches it by order number.
  useEffect(() => {
    let cancelled = false;

    const restore = async () => {
      let manufacturingData =
        location.state?.manufacturingData || location.state?.orderDetails;
      const orderNo = location.state?.order_number;

      if (!manufacturingData && orderNo) {
        try {
          const res = await axios.get(
            `${baseURL}/get-manufacturing-details/${encodeURIComponent(orderNo)}`
          );
          manufacturingData = res.data;
        } catch (error) {
          console.error("Could not load manufacturing order:", error);
          return;
        }
      }

      if (!manufacturingData || cancelled) return;

      const header = manufacturingData.uniqueData || {};
      const rawProducts = Array.isArray(manufacturingData.repeatedData)
        ? manufacturingData.repeatedData
        : [];

      const restoredProducts = rawProducts.map((item) => ({
        ...item,
        // Preserve the database primary key; backend uses it to update rows.
        id: item.id,
        category: item.category || "",
        code: item.code || item.PCode_BarCode || item.rbarcode || "",
        product_name: item.product_name || item.sub_category || "",
        metal_type: item.metal_type || "",
        design_name: item.design_name || item.design_master || "",
        purity: item.purity || "",
        gross_weight: item.gross_weight ?? "",
        stone_weight: item.stone_weight ?? "",
        stone_price: item.stone_price ?? "",
        weight_bw: item.weight_bw ?? "",
        va_on: item.va_on || "Gross Weight",
        va_percent: item.va_percent ?? "",
        wastage_weight: item.wastage_weight ?? "",
        total_weight_av: item.total_weight_av ?? "",
        size: item.size ?? "",
        rate: item.rate ?? "",
        rate_amt: item.rate_amt ?? "",
        mc_on: item.mc_on || "Per Gram",
        mc_per_gram: item.mc_per_gram ?? "",
        making_charges: item.making_charges ?? "",
        disscount: item.disscount ?? "",
        disscount_percentage: item.disscount_percentage ?? "",
        hm_charges: item.hm_charges ?? "",
        tax_percent: item.tax_percent ?? "",
        tax_amt: item.tax_amt ?? "",
        total_price: item.total_price ?? "",
        pricing: item.pricing || "By Weight",
        remarks: item.remarks || "",
        item_name: item.item_name || "",
        estimated_weight: item.estimated_weight ?? "",
        delivery_date: toInputDate(item.delivery_date),
        imagePreview: (() => {
          const img = item.imagePreview || item.product_image || item.image || "";
          return typeof img === "string" && img.startsWith("/uploads/")
            ? `${baseURL}${img}`
            : img;
        })(),
      }));

      const oldItems = Array.isArray(manufacturingData.oldItems)
        ? manufacturingData.oldItems
        : [];
      const schemes = Array.isArray(manufacturingData.memberSchemes)
        ? manufacturingData.memberSchemes
        : [];

      setOrderDetails(restoredProducts);
      setOldSalesData(oldItems);
      setSchemeSalesData(schemes);
      setOldTableData(oldItems);
      setSchemeTableData(schemes);

      // Header fields only. Do NOT spread `header` here: it can contain product
      // columns (gross_weight, rate ...) that would overwrite the entry fields.
      setFormData((prev) => ({
        ...prev,
        customer_id: header.customer_id || "",
        account_name: header.account_name || "",
        mobile: header.mobile || location.state?.mobile || "",
        email: header.email || "",
        address1: header.address1 || "",
        address2: header.address2 || "",
        city: header.city || "",
        pincode: header.pincode || "",
        state: header.state || "",
        state_code: header.state_code || "",
        aadhar_card: header.aadhar_card || "",
        gst_in: header.gst_in || "",
        pan_card: header.pan_card || "",
        terms: header.terms || prev.terms,
        date: toInputDate(header.date),
        order_number: header.order_number || orderNo || "",
      }));

      setPaymentDetails({
        ...emptyPayment,
        cash_amount: header.cash_amount ?? 0,
        card_amt: header.card_amt ?? 0,
        chq: header.chq || "",
        chq_amt: header.chq_amt ?? 0,
        online: header.online || "",
        online_amt: header.online_amt ?? 0,
      });

      setAdvanceAmount(
        Number(header.advance_amt ?? location.state?.advance_amt ?? 0)
      );

      setEditIndex(null);

      writeLS(LS.orderDetails, restoredProducts);
      writeLS(LS.oldSalesData, oldItems);
      writeLS(LS.schemeSalesData, schemes);
      writeLS("oldTableData", oldItems);
      writeLS("schemeTableData", schemes);
    };

    restore();

    return () => {
      cancelled = true;
    };
    // location.key changes for each navigation, including editing another order.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  // Select the worker from the restored mobile/account ID once workers are fetched.
  useEffect(() => {
    if (!customers.length) return;

    const header =
      location.state?.manufacturingData?.uniqueData ||
      location.state?.orderDetails?.uniqueData ||
      {};
    const mobile = header.mobile || location.state?.mobile || formData.mobile;
    const customerId = header.customer_id || formData.customer_id;

    let worker = null;

    if (customerId) {
      worker = customers.find(
        (item) => String(item.account_id) === String(customerId)
      );
    }

    if (!worker && mobile) {
      worker = customers.find(
        (item) => String(item.mobile || "").trim() === String(mobile).trim()
      );
    }

    if (worker) {
      handleCustomerChange(worker.account_id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customers, location.key]);

  const handleCustomerChange = (customerId) => {
    const customer = customers.find(
      (cust) => String(cust.account_id) === String(customerId)
    );

    if (customer) {
      setFormData((prevData) => ({
        ...prevData,
        customer_id: customer.account_id,
        account_name: customer.account_name || "",
        mobile: customer.mobile || "",
        email: customer.email || "",
        address1: customer.address1 || "",
        address2: customer.address2 || "",
        city: customer.city || "",
        pincode: customer.pincode || "",
        state: customer.state || "",
        state_code: customer.state_code || "",
        aadhar_card: customer.aadhar_card || "",
        gst_in: customer.gst_in || "",
        pan_card: customer.pan_card || "",
        invoice_number: prevData.invoice_number || "",
      }));

      setSelectedMobile(customer.mobile || "");

      setFilteredInvoices(
        uniqueInvoice.filter(
          (invoice) =>
            (invoice.customer_name &&
              customer.account_name &&
              invoice.customer_name.toLowerCase() ===
                customer.account_name.toLowerCase()) ||
            invoice.mobile === customer.mobile
        )
      );

      setCustomerImage(
        customer.images && customer.images.length > 0
          ? customer.images[0].filename
          : ""
      );
    } else {
      setFormData((prevData) => ({
        ...prevData,
        ...emptyCustomer,
        invoice_number: prevData.invoice_number || "",
      }));
      setSelectedMobile("");
      setFilteredInvoices(uniqueInvoice);
      setCustomerImage("");
    }
  };

  const formatDate = (date) => {
    const d = new Date(date);
    return `${String(d.getDate()).padStart(2, "0")}-${String(
      d.getMonth() + 1
    ).padStart(2, "0")}-${d.getFullYear()}`;
  };

  useEffect(() => {
    if (!returnData.date) {
      setReturnData((prev) => ({
        ...prev,
        date: formatDate(new Date()),
      }));
    }
  }, [returnData.date]);

  const handleInvoiceChange = (e) => {
    const selectedInvoiceNumber = e.target.value;
    const selectedInvoice = filteredInvoices.find(
      (invoice) => invoice.invoice_number === selectedInvoiceNumber
    );

    if (selectedInvoice) {
      setReturnData({
        ...returnData,
        invoice_number: selectedInvoiceNumber,
        date: selectedInvoice.date ? formatDate(selectedInvoice.date) : "",
        terms: selectedInvoice.terms || "",
      });
    } else {
      setReturnData({
        ...returnData,
        invoice_number: selectedInvoiceNumber,
        date: "",
        terms: "",
      });
    }
  };

  useEffect(() => {
    const fetchRepairs = async () => {
      try {
        const response = await axios.get(`${baseURL}/get-unique-repair-details`);

        const filteredData = (Array.isArray(response.data) ? response.data : [])
          .filter((item) => item.transaction_status === "Sales");

        setUniqueInvoice(filteredData);
        setFilteredInvoices(filteredData);
      } catch (error) {
        console.error("Error fetching repair details:", error);
      }
    };

    fetchRepairs();
  }, []);

  useEffect(() => {
    const fetchInvoiceDetails = async () => {
      if (!returnData.invoice_number) {
        setInvoiceDetails([]);
        return;
      }

      try {
        const response = await axios.get(
          `${baseURL}/getsales/${encodeURIComponent(returnData.invoice_number)}`
        );

        setInvoiceDetails(
          (Array.isArray(response.data) ? response.data : []).filter(
            (invoice) => invoice.status !== "Sale Returned"
          )
        );
      } catch (error) {
        console.error(
          `Error fetching details for ${returnData.invoice_number}:`,
          error
        );
        setInvoiceDetails([]);
      }
    };

    fetchInvoiceDetails();
  }, [returnData.invoice_number]);

  // Clears only the product image, so the worker and product fields stay filled.
  const clearProductImage = () => {
    setFormData((prev) => ({ ...prev, imagePreview: null, product_image: null }));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDiscountChange = (e) => {
    const discountValue = parseFloat(e.target.value) || 0;

    if (discountValue > 15) {
      alert("Discount cannot be greater than 15%");
      return;
    }

    setDiscount(discountValue);

    const updatedOrderDetails = orderDetails.map((item) => {
      const makingCharges = parseFloat(item.making_charges) || 0;
      const calculatedDiscount = (makingCharges * discountValue) / 100;
      const previousTotalPrice = parseFloat(item.total_price) || 0;
      const originalTotalPrice = item.original_total_price
        ? parseFloat(item.original_total_price)
        : previousTotalPrice;

      return {
        ...item,
        original_total_price: originalTotalPrice.toFixed(2),
        disscount: calculatedDiscount.toFixed(2),
        disscount_percentage: discountValue,
        total_price: (originalTotalPrice - calculatedDiscount).toFixed(2),
      };
    });

    setOrderDetails(updatedOrderDetails);
  };

  const resetProductFields = () => {
    setFormData((prev) => ({
      ...prev,
      id: undefined, code: "", product_id: "", opentag_id: "", metal: "",
      product_name: "", metal_type: "", design_name: "", purity: "", category: "",
      sub_category: "", gross_weight: "", stone_weight: "", weight_bw: "",
      stone_price: "", va_on: "Gross Weight", va_percent: "", wastage_weight: "",
      total_weight_av: "", mc_on: "Per Gram", mc_per_gram: "", making_charges: "",
      rate: "", rate_amt: "", tax_percent: "", tax_amt: "", hm_charges: "60.00",
      total_price: "", qty: "", imagePreview: null, product_image: null,
      remarks: "", size: "", disscount: "", disscount_percentage: "",
      item_name: "", estimated_weight: "", delivery_date: "",
    }));
  };

  const handleAdd = async () => {
    if (!validateItem(formData)) {
      alert("Please fill all product and item fields");
      return;
    }

    try {
      const imagePreview = await toDataUrl(formData.imagePreview);

      setOrderDetails((prev) => [
        ...prev,
        { ...toManufacturingRow(formData, products), id: undefined, imagePreview },
      ]);

      setEditIndex(null);
      resetProductFields();
    } catch (error) {
      console.error("Error adding product:", error);
      alert("Unable to add product.");
    }
  };

  const handleEdit = (index) => {
    const selectedProduct = orderDetails[index];
    if (!selectedProduct) return;

    setEditIndex(index);
    setFormData((prev) => ({
      ...prev,
      ...selectedProduct,
    }));
  };

  const handleUpdate = async () => {
    if (editIndex === null) return;

    if (!validateItem(formData)) {
      alert("Please fill all product and item fields");
      return;
    }

    try {
      const imagePreview = await toDataUrl(formData.imagePreview);
      const updatedProduct = {
        ...toManufacturingRow(formData, products),
        imagePreview,
      };

      setOrderDetails((prev) =>
        prev.map((item, index) => (index === editIndex ? updatedProduct : item))
      );

      setEditIndex(null);
      resetProductFields();
    } catch (error) {
      console.error("Error updating product:", error);
      alert("Unable to update product.");
    }
  };

  const handleDelete = (indexToDelete) => {
    if (!window.confirm("Are you sure you want to delete this item?")) return;

    setOrderDetails((prev) => prev.filter((_, index) => index !== indexToDelete));

    if (editIndex === indexToDelete) {
      setEditIndex(null);
      resetProductFields();
    } else if (editIndex !== null && indexToDelete < editIndex) {
      setEditIndex((prev) => prev - 1);
    }

    alert("Product deleted successfully");
  };

  const totalPrice = orderDetails.reduce(
    (sum, item) => sum + (parseFloat(item.total_price) || 0),
    0
  );

  const handleCheckboxChange = (event, index) => {
    if (!invoiceDetails?.length) return;

    const isChecked = event.target.checked;
    const updatedSelectedRows = isChecked
      ? [...selectedRows, index]
      : selectedRows.filter((i) => i !== index);

    setSelectedRows(updatedSelectedRows);
    setIsAllSelected(updatedSelectedRows.length === invoiceDetails.length);
  };

  const handleSelectAllChange = (event) => {
    if (!invoiceDetails?.length) return;

    const isChecked = event.target.checked;
    setSelectedRows(isChecked ? invoiceDetails.map((_, index) => index) : []);
    setIsAllSelected(isChecked);
  };

  const handleCheckout = async () => {
    if (!invoiceDetails?.length || !selectedRows.length) return;

    try {
      const selectedInvoices = selectedRows.map((i) => invoiceDetails[i]);

      const responses = await Promise.allSettled([
        axios.post(`${baseURL}/updateRepairDetails`, {
          updates: selectedInvoices.map((inv) => ({
            id: inv.id,
            status: "Sale Returned",
          })),
        }),
        axios.post(`${baseURL}/updateOpenTags`, {
          updates: selectedInvoices.map((inv) => ({
            PCode_BarCode: inv.code,
            Status: "Sale Returned",
          })),
        }),
        axios.post(`${baseURL}/updateProduct`, {
          updates: selectedInvoices.map((inv) => ({
            product_id: inv.product_id,
            qty: inv.qty,
            gross_weight: inv.gross_weight,
          })),
        }),
        axios.post(`${baseURL}/addAvailableEntry`, {
          codes: selectedInvoices.map((inv) => inv.code),
        }),
      ]);

      if (responses.some((res) => res.status === "rejected")) {
        alert("Some updates failed. Please check console for details.");
        console.error("Sale return update failures:", responses);
      } else {
        alert("Sale Return added Successfully!");
      }
    } catch (error) {
      console.error("Error during checkout:", error);
      alert("An error occurred during checkout. Please try again.");
    }
  };

  const salesTaxableAmount = selectedRows.reduce((sum, rowIndex) => {
    const detail = invoiceDetails?.[rowIndex];
    if (!detail) return sum;

    return (
      sum +
      (parseFloat(detail.stone_price) || 0) +
      (parseFloat(detail.making_charges) || 0) +
      (parseFloat(detail.rate_amt) || 0) -
      (parseFloat(detail.disscount) || 0) -
      (parseFloat(detail.festival_discount) || 0)
    );
  }, 0);

  const salesTaxAmount = selectedRows.reduce(
    (sum, rowIndex) =>
      sum + (parseFloat(invoiceDetails?.[rowIndex]?.tax_amt) || 0),
    0
  );

  const salesNetAmount = salesTaxableAmount + salesTaxAmount;

  const isSameMonth = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();

    return (
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear()
    );
  };

  const allSelectedRowsAreThisMonth = selectedRows.every((rowIndex) =>
    isSameMonth(invoiceDetails?.[rowIndex]?.date)
  );

  const salesAmountToPass = allSelectedRowsAreThisMonth
    ? salesNetAmount
    : salesTaxableAmount;

  const totalAmount = orderDetails.reduce(
    (sum, item) =>
      sum +
      (parseFloat(item.stone_price) || 0) +
      (parseFloat(item.making_charges) || 0) +
      (parseFloat(item.rate_amt) || 0) +
      (parseFloat(item.hm_charges) || 0),
    0
  );

  const discountAmt = orderDetails.reduce(
    (sum, item) => sum + (parseFloat(item.disscount) || 0),
    0
  );

  const taxableAmount = totalAmount - discountAmt;

  const taxAmount = orderDetails.reduce(
    (sum, item) => sum + (parseFloat(item.tax_amt) || 0),
    0
  );

  const netAmount = taxableAmount + taxAmount;

  const oldItemsAmount = location.state?.old_exchange_amt
    ? parseFloat(location.state.old_exchange_amt)
    : oldSalesData.reduce(
        (sum, item) => sum + (parseFloat(item.total_amount) || 0),
        0
      );

  const schemeAmount = location.state?.scheme_amt
    ? parseFloat(location.state.scheme_amt)
    : schemeSalesData.reduce(
        (sum, item) => sum + (parseFloat(item.paid_amount) || 0),
        0
      );

  const payableAmount =
    netAmount -
    (schemeAmount +
      oldItemsAmount +
      salesAmountToPass +
      (Number(advanceAmount) || 0));

  const netPayableAmount = Math.round(payableAmount);

  const resetForm = () => {
    setFormData((prev) => ({
      ...prev,
      ...emptyCustomer,
      date: "",
      order_number: "",
    }));

    setPaymentDetails(emptyPayment);
  };

  const clearData = () => {
    setOldSalesData([]);
    setSchemeSalesData([]);
    setOrderDetails([]);
    setPaymentDetails(emptyPayment);
    setOldTableData([]);
    setSchemeTableData([]);
    setAdvanceAmount(0);
    setEditIndex(null);

    ALL_LS_KEYS.forEach((key) => localStorage.removeItem(key));
  };

  // Cancel: drop the draft so the next Create / Edit starts clean.
  const handleBack = () => {
    clearData();
    navigate(-1);
  };

  const handleAddCustomer = (mobile) => {
    navigate("/customermaster", {
      state: { from: "/manufacturing", mobile },
    });
  };

  // Save new Manufacturing orders or update an existing order using row IDs.
  const handleSave = async () => {
    if (!formData.account_name || !formData.mobile) {
      alert("Please select the Worker");
      return;
    }

    if (!orderDetails.length) {
      alert("Please add at least one product");
      return;
    }

    try {
      const itemsWithImages = await Promise.all(
        orderDetails.map(async (item) => ({
          ...item,
          imagePreview: await toDataUrl(item.imagePreview),
        }))
      );

      const dataToSave = {
        orderDetails: itemsWithImages.map((item) => ({
          ...item,
          // Do not send a browser File object as a JSON field.
          product_image:
            typeof item.product_image === "string"
              ? item.product_image
              : undefined,
          order_number: formData.order_number,
          date: formData.date,
          transaction_status: "Manufacturing",
          manufacturing_status: item.manufacturing_status || "Pending",
          customer_id: formData.customer_id,
          mobile: formData.mobile,
          account_name: formData.account_name,
          email: formData.email,
          address1: formData.address1,
          address2: formData.address2,
          city: formData.city,
          pincode: formData.pincode,
          state: formData.state,
          state_code: formData.state_code,
          aadhar_card: formData.aadhar_card,
          gst_in: formData.gst_in,
          pan_card: formData.pan_card,
          terms: formData.terms,
          cash_amount: paymentDetails.cash_amount || 0,
          card_amt: paymentDetails.card_amt || 0,
          chq: paymentDetails.chq || "",
          chq_amt: paymentDetails.chq_amt || 0,
          online: paymentDetails.online || "",
          online_amt: paymentDetails.online_amt || 0,
        })),
        oldItems: oldSalesData,
        memberSchemes: schemeSalesData,
        oldItemsAmount: oldItemsAmount || 0,
        schemeAmount: schemeAmount || 0,
        salesNetAmount: salesAmountToPass || 0,
        advanceAmount: Number(advanceAmount) || 0,
        customerImage,
        // Backend can use this to distinguish edit from a new order.
        is_edit: isEditMode,
        original_order_number:
          location.state?.order_number || formData.order_number,
      };

      const response = await axios.post(
        `${baseURL}/save-manufacturing-details`,
        dataToSave
      );

      alert(
        `Manufacturing ${
          response.data?.order_number || formData.order_number || ""
        } saved successfully`
      );

      clearData();
      resetForm();
      navigate("/manufacturingtable");
    } catch (error) {
      console.error("Error saving Manufacturing data:", error);
      alert(
        error.response?.data?.message ||
          error.response?.data?.error ||
          "Error saving Manufacturing data"
      );
    }
  };

  const resetSaleReturnForm = () => {
    setReturnData({ invoice_number: "" });
    setSelectedRows([]);
    setIsAllSelected(false);
  };

  return (
    <div className="main-container">
      <Container className="sales-form-container-orders">
        <Form>
          <div className="sales-form">
            <div className="sales-form-left">
              <CustomerDetails
                formData={formData}
                setFormData={setFormData}
                handleCustomerChange={handleCustomerChange}
                handleAddCustomer={handleAddCustomer}
                customers={customers}
                setSelectedMobile={setSelectedMobile}
                customerImage={customerImage}
                setCustomerImage={setCustomerImage}
                nameLabel="Worker Name"
              />
            </div>

            <div className="sales-form-right">
              <InvoiceDetails
                formData={formData}
                setFormData={setFormData}
                label="Manufacturing Number"
              />
            </div>
          </div>

          <div className="sales-form-section" style={{ marginTop: "-20px" }}>
            <ProductDetails
              isManufacturing
              formData={formData}
              handleChange={handleChange}
              handleBarcodeChange={handleBarcodeChange}
              handleAdd={handleAdd}
              handleUpdate={handleUpdate}
              isEditing={editIndex !== null}
              products={products}
              data={data}
              categoryOptions={categoryOptions}
              subcategoryOptions={subcategoryOptions}
              designOptions={designOptions}
              purityOptions={purityOptions}
              handleImageChange={handleImageChange}
              fileInputRef={fileInputRef}
              clearImage={clearProductImage}
              captureImage={captureImage}
              setShowWebcam={setShowWebcam}
              showWebcam={showWebcam}
              webcamRef={webcamRef}
              setShowOptions={setShowOptions}
              showOptions={showOptions}
            />
          </div>

          <div className="sales-form-section">
            <ProductTable
              isManufacturing
              orderDetails={orderDetails}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          </div>

          <div className="sales-form2">
            <div className="sales-form-third">
              <SalesFormSection
                metal={metal}
                setMetal={setMetal}
                setOldSalesData={setOldSalesData}
                oldTableData={oldTableData}
                setOldTableData={setOldTableData}
                setSchemeSalesData={setSchemeSalesData}
                schemeTableData={schemeTableData}
                setSchemeTableData={setSchemeTableData}
                orderDetails={orderDetails}
                selectedMobile={formData.mobile}
                setFilteredInvoices={setFilteredInvoices}
                uniqueInvoice={uniqueInvoice}
                setUniqueInvoice={setUniqueInvoice}
                invoiceDetails={invoiceDetails}
                setInvoiceDetails={setInvoiceDetails}
                handleInvoiceChange={handleInvoiceChange}
                returnData={returnData}
                setReturnData={setReturnData}
                filteredInvoices={filteredInvoices}
                selectedRows={selectedRows}
                setSelectedRows={setSelectedRows}
                isAllSelected={isAllSelected}
                setIsAllSelected={setIsAllSelected}
                handleCheckboxChange={handleCheckboxChange}
                handleSelectAllChange={handleSelectAllChange}
                salesTaxableAmount={salesTaxableAmount}
                salesTaxAmount={salesTaxAmount}
                salesNetAmount={salesNetAmount}
                resetSaleReturnForm={resetSaleReturnForm}
                handleCheckout={handleCheckout}
              />
            </div>

            <div className="sales-form-fourth">
              <PaymentDetails
                paymentDetails={paymentDetails}
                setPaymentDetails={setPaymentDetails}
                handleSave={handleSave}
                handleBack={handleBack}
                totalPrice={totalPrice}
                orderDetails={orderDetails}
                taxableAmount={taxableAmount}
                discountAmt={discountAmt}
                totalAmount={totalAmount}
                taxAmount={taxAmount}
                netAmount={netAmount}
                oldItemsAmount={oldItemsAmount}
                schemeAmount={schemeAmount}
                netPayableAmount={netPayableAmount}
                oldSalesData={oldSalesData}
                schemeSalesData={schemeSalesData}
                salesNetAmount={salesNetAmount}
                salesAmountToPass={salesAmountToPass}
                salesTaxableAmount={salesTaxableAmount}
                discount={discount}
                handleDiscountChange={handleDiscountChange}
                setAdvanceAmount={setAdvanceAmount}
                advanceAmount={advanceAmount}
              />
            </div>
          </div>
        </Form>
      </Container>
    </div>
  );
};

export default ManufacturingForm;