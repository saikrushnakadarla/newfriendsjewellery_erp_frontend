import React, { useState, useEffect } from "react";
import { Container, Form } from "react-bootstrap";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import baseURL from "./../../../../Url/NodeBaseURL";

// ---- Reused UNCHANGED from the Orders folder ----
import CustomerDetails from "./CustomerDetails";
import InvoiceDetails from "./InvoiceDetails";
import ProductDetails from "./ProductDetails";
import ProductTable from "./ProductTable";
import PaymentDetails from "./PaymentDetails";
import SalesFormSection from "./SalesForm3Section";
import useProductHandlers from "./hooks/useProductHandlers";
import useCalculations from "./hooks/useCalculations";
import "./../Sales/SalesForm.css";
import "../OrderSection/OrderForm.css";

const ManufacturingForm = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // NOTE: this state now holds WORKERS (Employee Compensation).
  // The name is kept as "customers" so CustomerDetails and
  // handleCustomerChange keep working without further changes.
  const [customers, setCustomers] = useState([]);
  const [metal, setMetal] = useState("");
  const [selectedMobile, setSelectedMobile] = useState("");

  const [oldSalesData, setOldSalesData] = useState(
    JSON.parse(localStorage.getItem("oldSalesData")) || []
  );
  const [schemeSalesData, setSchemeSalesData] = useState(
    JSON.parse(localStorage.getItem("schemeSalesData")) || []
  );

  useEffect(() => {
    localStorage.setItem("oldSalesData", JSON.stringify(oldSalesData));
  }, [oldSalesData]);

  useEffect(() => {
    localStorage.setItem("schemeSalesData", JSON.stringify(schemeSalesData));
  }, [schemeSalesData]);

  const [orderDetails, setOrderDetails] = useState(
    JSON.parse(localStorage.getItem("orderDetails")) || []
  );

  const [paymentDetails, setPaymentDetails] = useState(
    JSON.parse(localStorage.getItem("paymentDetails")) || {
      cash_amount: 0,
      card_amt: 0,
      chq: "",
      chq_amt: 0,
      online: "",
      online_amt: 0,
    }
  );

  const {
    formData,
    setFormData,
    products,
    data,
    isQtyEditable,
    handleChange,
    handleBarcodeChange,
    handleProductChange,
    handleProductNameChange,
    handleMetalTypeChange,
    handleDesignNameChange,
    filteredDesignOptions,
    filteredPurityOptions,
    filteredMetalTypes,
    uniqueProducts,
    metaltypeOptions,
    categoryOptions,
    subcategoryOptions,
    designOptions,
    purityOptions,
    isBarcodeSelected,
    handleImageChange,
    image,
    fileInputRef,
    clearImage,
    captureImage,
    setShowWebcam,
    showWebcam,
    webcamRef,
    setShowOptions,
    showOptions,
    advance_amt,
  } = useProductHandlers();

  useCalculations(formData, setFormData);

  // ---- Workers (account_group = "Employee Compensation") ----
  useEffect(() => {
    const fetchWorkers = async () => {
      try {
        const response = await fetch(`${baseURL}/get/account-details`);
        if (!response.ok) throw new Error("Failed to fetch workers");
        const result = await response.json();
        setCustomers(
          result.filter((item) => item.account_group === "Employee Compensation")
        );
      } catch (error) {
        console.error("Error fetching workers:", error);
      }
    };
    fetchWorkers();
  }, []);

  // Next number (shares the Orders number sequence)
  useEffect(() => {
    const fetchLastNumber = async () => {
      try {
        const response = await axios.get(`${baseURL}/lastOrderNumber`);
        setFormData((prev) => ({
          ...prev,
          order_number: location.state?.order_number || response.data.lastOrderNumber,
        }));
      } catch (error) {
        console.error("Error fetching manufacturing number:", error);
      }
    };
    fetchLastNumber();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    localStorage.setItem("orderDetails", JSON.stringify(orderDetails));
  }, [orderDetails]);

  useEffect(() => {
    localStorage.setItem("paymentDetails", JSON.stringify(paymentDetails));
  }, [paymentDetails]);

  const [uniqueInvoice, setUniqueInvoice] = useState([]);
  const [filteredInvoices, setFilteredInvoices] = useState([]);
  const [invoiceDetails, setInvoiceDetails] = useState(null);
  const [returnData, setReturnData] = useState({ invoice_number: "" });

  const formatDate = (date) => {
    const d = new Date(date);
    return `${String(d.getDate()).padStart(2, "0")}-${String(
      d.getMonth() + 1
    ).padStart(2, "0")}-${d.getFullYear()}`;
  };

  useEffect(() => {
    if (!returnData.date) {
      setReturnData({ ...returnData, date: formatDate(new Date()) });
    }
  }, [returnData, setReturnData]);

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
        const filteredData = response.data.filter(
          (item) => item.transaction_status === "Sales"
        );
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
          `${baseURL}/getsales/${returnData.invoice_number}`
        );
        setInvoiceDetails(
          response.data.filter((invoice) => invoice.status !== "Sale Returned") || []
        );
      } catch (error) {
        console.error(`Error fetching details for ${returnData.invoice_number}:`, error);
        setInvoiceDetails([]);
      }
    };
    fetchInvoiceDetails();
  }, [returnData.invoice_number]);

  const [customerImage, setCustomerImage] = useState("");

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

  // Fills the form from the selected worker
  const handleCustomerChange = (customerId) => {
    const customer = customers.find(
      (cust) => String(cust.account_id) === String(customerId)
    );

    if (customer) {
      setFormData((prevData) => ({
        ...prevData,
        customer_id: customerId,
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

  const [editIndex, setEditIndex] = useState(null);

  const handleImageUpload = (file) => {
    setFormData((prev) => ({ ...prev, product_image: file }));
  };

  const [discount, setDiscount] = useState();

  const handleDiscountChange = (e) => {
    const discountValue = parseFloat(e.target.value) || 0;
    if (discountValue > 15) {
      alert("Discount cannot be greater than 15%");
      return;
    }
    setDiscount(discountValue);

    const storedOrderDetails =
      JSON.parse(localStorage.getItem("orderDetails")) || [];

    const updatedOrderDetails = storedOrderDetails.map((item) => {
      const makingCharges = parseFloat(item.making_charges) || 0;
      const calculatedDiscount = (makingCharges * discountValue) / 100;
      const previousTotalPrice = parseFloat(item.total_price) || 0;
      const originalTotalPrice = item.original_total_price
        ? parseFloat(item.original_total_price)
        : previousTotalPrice;
      const updatedTotalPrice = originalTotalPrice - calculatedDiscount;

      return {
        ...item,
        original_total_price: originalTotalPrice.toFixed(2),
        disscount: calculatedDiscount.toFixed(2),
        total_price: updatedTotalPrice.toFixed(2),
      };
    });

    setOrderDetails(updatedOrderDetails);
    localStorage.setItem("orderDetails", JSON.stringify(updatedOrderDetails));
  };

  const resetProductFields = () => {
    setFormData((prev) => ({
      ...prev,
      code: "",
      product_id: "",
      metal: "",
      product_name: "",
      metal_type: "",
      design_name: "",
      purity: "",
      category: "",
      sub_category: "",
      gross_weight: "",
      stone_weight: "",
      weight_bw: "",
      stone_price: "",
      va_on: "Gross Weight",
      va_percent: "",
      wastage_weight: "",
      total_weight_av: "",
      mc_on: "MC %",
      mc_per_gram: "",
      making_charges: "",
      rate: "",
      rate_amt: "",
      tax_percent: "",
      tax_amt: "",
      hm_charges: "60.00",
      total_price: "",
      qty: "",
      imagePreview: null,
      remarks: "",
      size: "",
    }));
  };

  const handleAdd = () => {
    setOrderDetails((prevDetails) => [
      ...prevDetails,
      { ...formData, imagePreview: formData.imagePreview },
    ]);
    setFormData((prevData) => ({
      ...prevData,
      disscount: "",
      disscount_percentage: "",
    }));
    resetProductFields();
  };

  const handleEdit = (index) => {
    setEditIndex(index);
    setFormData((prevFormData) => ({
      ...prevFormData,
      ...orderDetails[index],
    }));
  };

  const handleUpdate = () => {
    setOrderDetails(
      orderDetails.map((item, index) =>
        index === editIndex ? { ...formData } : item
      )
    );
    setEditIndex(null);
    resetProductFields();
  };

  const handleDelete = (indexToDelete) => {
    if (window.confirm("Are you sure you want to delete this item?")) {
      setOrderDetails(orderDetails.filter((_, index) => index !== indexToDelete));
      alert("Product deleted successfully");
    }
  };

  const totalPrice = orderDetails.reduce(
    (sum, item) => sum + parseFloat(item.total_price || 0),
    0
  );

  const [oldTableData, setOldTableData] = useState(() => {
    const savedData = localStorage.getItem("oldTableData");
    return savedData ? JSON.parse(savedData) : [];
  });

  const [schemeTableData, setSchemeTableData] = useState(() => {
    const savedData = localStorage.getItem("schemeTableData");
    return savedData ? JSON.parse(savedData) : [];
  });

  const resetForm = () => {
    setFormData((prev) => ({
      ...prev,
      ...emptyCustomer,
      date: "",
      order_number: "",
    }));
    setPaymentDetails({
      cash_amount: 0,
      card_amt: 0,
      chq: "",
      chq_amt: 0,
      online: "",
      online_amt: 0,
    });
  };

  // ---- Sale return selection ----
  const [selectedRows, setSelectedRows] = useState([]);
  const [isAllSelected, setIsAllSelected] = useState(false);

  const handleCheckboxChange = (event, index) => {
    if (!invoiceDetails.length) return;
    const isChecked = event.target.checked;
    const updatedSelectedRows = isChecked
      ? [...selectedRows, index]
      : selectedRows.filter((i) => i !== index);
    setSelectedRows(updatedSelectedRows);
    setIsAllSelected(updatedSelectedRows.length === invoiceDetails.length);
  };

  const handleSelectAllChange = (event) => {
    if (!invoiceDetails.length) return;
    const isChecked = event.target.checked;
    setSelectedRows(isChecked ? invoiceDetails.map((_, index) => index) : []);
    setIsAllSelected(isChecked);
  };

  const handleCheckout = async () => {
    if (!invoiceDetails.length || !selectedRows.length) return;

    try {
      const selectedInvoices = selectedRows.map((i) => invoiceDetails[i]);

      const responses = await Promise.allSettled([
        axios.post(`${baseURL}/updateRepairDetails`, {
          updates: selectedInvoices.map((inv) => ({ id: inv.id, status: "Sale Returned" })),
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
      } else {
        alert("Sale Return added Successfully!");
      }
    } catch (error) {
      console.error("Error during checkout:", error);
      alert("An error occurred during checkout. Please try again.");
    }
  };

  const salesTaxableAmount = selectedRows.reduce((sum, rowIndex) => {
    const detail = invoiceDetails[rowIndex];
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
    (sum, rowIndex) => sum + parseFloat(invoiceDetails[rowIndex].tax_amt || 0),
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
    isSameMonth(invoiceDetails[rowIndex]?.date)
  );

  const salesAmountToPass = allSelectedRowsAreThisMonth
    ? salesNetAmount
    : salesTaxableAmount;

  const handleBack = () => navigate(-1);

  const handleAddCustomer = (mobile) => {
    navigate("/customermaster", { state: { from: "/manufacturing", mobile } });
  };

  // ---- Totals ----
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
    (sum, item) => sum + parseFloat(item.tax_amt || 0),
    0
  );
  const netAmount = taxableAmount + taxAmount;

  const oldItemsAmount = location.state?.old_exchange_amt
    ? parseFloat(location.state.old_exchange_amt)
    : oldSalesData.reduce((sum, item) => sum + parseFloat(item.total_amount || 0), 0);

  const schemeAmount = location.state?.scheme_amt
    ? parseFloat(location.state.scheme_amt)
    : schemeSalesData.reduce((sum, item) => sum + parseFloat(item.paid_amount || 0), 0);

  const [advanceAmount, setAdvanceAmount] = useState(advance_amt || 0);

  const payableAmount =
    netAmount - (schemeAmount + oldItemsAmount + salesAmountToPass + (Number(advanceAmount) || 0));
  const netPayableAmount = Math.round(payableAmount);

  const clearData = () => {
    setOldSalesData([]);
    setSchemeSalesData([]);
    setOrderDetails([]);
    setPaymentDetails({
      cash_amount: 0,
      card_amt: 0,
      chq: "",
      chq_amt: 0,
      online: "",
      online_amt: 0,
    });
    setOldTableData([]);
    setSchemeTableData([]);
    [
      "oldSalesData",
      "schemeSalesData",
      "orderDetails",
      "paymentDetails",
      "oldTableData",
      "schemeTableData",
      "discount",
    ].forEach((k) => localStorage.removeItem(k));
  };

  // ---- Save (posts FIRST, then clears + navigates) ----
  const handleSave = async () => {
    if (!formData.account_name || !formData.mobile) {
      alert("Please select the Worker");
      return;
    }
    if (orderDetails.length === 0) {
      alert("Please add at least one product");
      return;
    }

    const dataToSave = {
      orderDetails: orderDetails.map((item) => ({
        ...item,
        transaction_status: "Manufacturing",
        manufacturing_status: "Pending",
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
    };

    try {
      await axios.post(`${baseURL}/save-order-details`, dataToSave);
      alert("Manufacturing added successfully");
      clearData();
      resetForm();
      navigate("/manufacturingtable");
    } catch (error) {
      console.error("Error saving data:", error);
      alert("Error saving data");
    }
  };

  const resetSaleReturnForm = () => setReturnData({ invoice_number: "" });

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
              <InvoiceDetails formData={formData} setFormData={setFormData} />
            </div>
          </div>

          <div className="sales-form-section" style={{ marginTop: "-20px" }}>
            <ProductDetails
              formData={formData}
              handleChange={handleChange}
              handleBarcodeChange={handleBarcodeChange}
              handleProductChange={handleProductChange}
              handleProductNameChange={handleProductNameChange}
              handleMetalTypeChange={handleMetalTypeChange}
              handleDesignNameChange={handleDesignNameChange}
              handleAdd={handleAdd}
              products={products}
              data={data}
              uniqueProducts={uniqueProducts}
              categoryOptions={categoryOptions}
              subcategoryOptions={subcategoryOptions}
              purityOptions={purityOptions}
              designOptions={designOptions}
              metaltypeOptions={metaltypeOptions}
              filteredMetalTypes={filteredMetalTypes}
              filteredPurityOptions={filteredPurityOptions}
              filteredDesignOptions={filteredDesignOptions}
              isBarcodeSelected={isBarcodeSelected}
              isQtyEditable={isQtyEditable}
              handleUpdate={handleUpdate}
              isEditing={editIndex !== null}
              handleImageUpload={handleImageUpload}
              handleImageChange={handleImageChange}
              image={image}
              fileInputRef={fileInputRef}
              clearImage={clearImage}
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