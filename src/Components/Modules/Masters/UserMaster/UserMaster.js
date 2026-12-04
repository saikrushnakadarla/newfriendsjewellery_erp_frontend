import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import InputField from "../../../Pages/InputField/InputField";
import { Row, Col, Modal, Button } from "react-bootstrap";
import axios from "axios";
import baseURL from "../../../../Url/NodeBaseURL"; // Ensure this is correctly set

// "super admin" -> "Super Admin" (display only, the stored value stays lowercase)
const toLabel = (v) => String(v || "").replace(/\b\w/g, (c) => c.toUpperCase());

// Used only if the /user-types API cannot be reached
const DEFAULT_TYPES = [
  { id: null, user_type: "super admin" },
  { id: null, user_type: "admin" },
  { id: null, user_type: "operator" },
];

function UserMaster() {
  const navigate = useNavigate();
  const { id } = useParams(); // Get ID from URL

  // Form state
  const [formData, setFormData] = useState({
    user_name: "",
    email: "",
    phone_number: "",
    role: "",
    password: "",
    retype_password: "",
    full_name: "",
  });

  // ---------- User types (from the usertype table) ----------
  const [userTypes, setUserTypes] = useState(DEFAULT_TYPES);
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [newUserType, setNewUserType] = useState("");
  const [typeError, setTypeError] = useState("");
  const [typeSaving, setTypeSaving] = useState(false);

  const fetchUserTypes = async () => {
    try {
      const response = await axios.get(`${baseURL}/user-types`);
      if (Array.isArray(response.data) && response.data.length > 0) {
        setUserTypes(response.data);
      }
    } catch (error) {
      console.error("Error fetching user types:", error.response?.data || error.message);
    }
  };

  useEffect(() => {
    fetchUserTypes();
  }, []);

  const openTypeModal = () => {
    setNewUserType("");
    setTypeError("");
    setShowTypeModal(true);
  };

  const closeTypeModal = () => {
    if (typeSaving) return;
    setShowTypeModal(false);
  };

  const handleAddUserType = async () => {
    // Same normalisation the backend uses: trim, single spaces, lowercase
    const name = newUserType.trim().replace(/\s+/g, " ").toLowerCase();
    if (!name) {
      setTypeError("Please enter a user type name.");
      return;
    }

    setTypeSaving(true);
    setTypeError("");
    try {
      const response = await axios.post(`${baseURL}/user-types`, { user_type: name });
      await fetchUserTypes();
      // Select the newly added type in the form
      setFormData((prev) => ({ ...prev, role: response.data.user_type }));
      setShowTypeModal(false);
      setNewUserType("");
    } catch (error) {
      if (!error.response) {
        setTypeError("Cannot reach the server. Check that Node is running.");
      } else if (error.response.status === 404) {
        setTypeError(
          "User type API not found. Add userTypeRoutes.js to the backend and restart Node."
        );
      } else {
        setTypeError(error.response.data?.message || "Could not add user type.");
      }
    } finally {
      setTypeSaving(false);
    }
  };
  // -----------------------------------------------------------

  // Fetch user data for editing
  useEffect(() => {
    const fetchUser = async () => {
      if (id) {
        try {
          console.log(`Fetching user with ID: ${id}`);
          const response = await axios.get(`${baseURL}/users/${id}`);
          console.log("Fetched user data:", response.data);

          if (response.data) {
            setFormData((prevData) => ({
              ...prevData,
              user_name: response.data.user_name || "",
              email: response.data.email || "",
              phone_number: response.data.phone_number || "",
              // lowercase so old values like "Operator" match the dropdown
              role: String(response.data.role || "").trim().toLowerCase(),
              password: response.data.password || "", // Blank for security
              retype_password: response.data.retype_password || "", // Blank for security
              full_name: response.data.full_name || "",
            }));
          } else {
            console.warn("User data is empty. Please verify the API response.");
          }
        } catch (error) {
          console.error("Error fetching user data:", error.response?.data || error.message);
          alert("Failed to fetch user data. Please try again later.");
        }
      }
    };

    fetchUser();
  }, [id]);

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    // Capitalize first letter of username
    let updatedValue = value;
    if (name === "user_name") {
      updatedValue = value.toUpperCase();
    }

    // Ensure phone number contains only digits and is limited to 10 characters
    if (name === "phone_number") {
      updatedValue = value.replace(/\D/g, "").slice(0, 10);
    }

    setFormData((prevData) => ({
      ...prevData,
      [name]: updatedValue,
    }));
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validate passwords match
    if (formData.password !== formData.retype_password) {
      alert("Passwords do not match!");
      return;
    }

    // Validate phone number is exactly 10 digits
    if (!/^\d{10}$/.test(formData.phone_number)) {
      alert("Phone number must be exactly 10 digits.");
      return;
    }

    // Link the user to the usertype row as well as storing the role text
    const selectedType = userTypes.find((t) => t.user_type === formData.role);
    const payload = {
      ...formData,
      user_type_id: selectedType ? selectedType.id : null,
    };

    try {
      if (id) {
        // Update user
        await axios.put(`${baseURL}/users/${id}`, payload);
        alert("User updated successfully");
      } else {
        // Create new user
        await axios.post(`${baseURL}/users`, payload);
        alert("User created successfully");
      }
      navigate("/usertable"); // Redirect after success
    } catch (error) {
      console.error("Error saving user:", error.message);
      alert("An error occurred while saving the user.");
    }
  };

  // Handle back/close button
  const handleBack = () => {
    navigate("/usertable");
  };

  // Dropdown options come from the usertype table
  const roleOptions = userTypes.map((t) => ({
    value: t.user_type,
    label: toLabel(t.user_type),
  }));

  return (
    <div className="main-container">
      <div className="customer-master-container">
        <h2>{id ? "Edit User" : "Add User"}</h2>
        <form className="customer-master-form" onSubmit={handleSubmit}>
          {/* Row 1 */}
          <Row>
            <Col md={4}>
              <InputField
                label="User Name"
                name="user_name"
                value={formData.user_name}
                onChange={handleChange}
                required
                autoFocus
              />
            </Col>

            <Col md={4}>
              <InputField
                label="Email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </Col>
            <Col md={4}>
              <InputField
                label="Phone Number"
                name="phone_number"
                value={formData.phone_number}
                onChange={handleChange}
                required
              />
            </Col>
            <Col md={4}>
              {/* User Type select with a + button beside it */}
              <div style={{ display: "flex", alignItems: "flex-end", gap: "8px" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <InputField
                    label="User Type"
                    name="role"
                    type="select"
                    value={formData.role}
                    onChange={handleChange}
                    required
                    options={roleOptions}
                  />
                </div>
                <button
                  type="button"
                  onClick={openTypeModal}
                  title="Add new user type"
                  aria-label="Add new user type"
                  style={{
                    flexShrink: 0,
                    width: "38px",
                    height: "38px",
                    marginBottom: "16px",
                    border: "none",
                    borderRadius: "6px",
                    background: "#a36e29",
                    color: "#ffffff",
                    fontSize: "22px",
                    lineHeight: 1,
                    cursor: "pointer",
                  }}
                >
                  +
                </button>
              </div>
            </Col>
            <Col md={4}>
              <InputField
                label="Password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                required
              />
            </Col>
            <Col md={4}>
              <InputField
                label="Retype Password"
                name="retype_password"
                value={formData.retype_password}
                onChange={handleChange}
                required
              />
            </Col>
          </Row>
          {/* Buttons */}
          <div className="sup-button-container">
            <button
              type="button"
              className="cus-back-btn"
              onClick={handleBack}
            >
              Close
            </button>
            <button type="submit" className="cus-submit-btn">
              {id ? "Update" : "Save"}
            </button>
          </div>
        </form>
      </div>

      {/* Add User Type modal */}
      <Modal show={showTypeModal} onHide={closeTypeModal} centered>
        <Modal.Header closeButton>
          <Modal.Title style={{ fontSize: "18px", color: "#a36e29" }}>
            Add User Type
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <label
            htmlFor="new-user-type"
            style={{ display: "block", marginBottom: "6px", fontWeight: 600 }}
          >
            User Type Name
          </label>
          <input
            id="new-user-type"
            type="text"
            className="form-control"
            placeholder="e.g. manager"
            value={newUserType}
            maxLength={50}
            autoFocus
            onChange={(e) => {
              setNewUserType(e.target.value);
              setTypeError("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddUserType();
              }
            }}
          />
          {typeError && (
            <div style={{ color: "#c0392b", fontSize: "13px", marginTop: "8px" }}>
              {typeError}
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={closeTypeModal} disabled={typeSaving}>
            Cancel
          </Button>
          <Button
            onClick={handleAddUserType}
            disabled={typeSaving}
            style={{ backgroundColor: "#a36e29", borderColor: "#a36e29" }}
          >
            {typeSaving ? "Saving..." : "Add"}
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}

export default UserMaster;