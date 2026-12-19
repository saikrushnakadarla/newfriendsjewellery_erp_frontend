import React, { useEffect, useRef } from "react";
import Select from "react-select";
import CreatableSelect from "react-select/creatable";
import "./InputFieldSales.css";

const DATE_MIN = "1000-01-01";
const DATE_MAX = "9999-12-31";

const InputField = ({
  label,
  type = "text",
  placeholder,
  value,
  readOnly,
  onChange,
  onKeyDown,
  name,
  options = [],
  required = false,
  max,
  min,
  autoFocus,
  nextRef,
  allowCustomInput = false,
}) => {
  const customStyles = {
    control: (provided, state) => ({
      ...provided,
      borderColor: "#A26D2B",
      boxShadow: state.isFocused ? "0 0 0 1px #A26D2B" : "none",
      "&:hover": { borderColor: "#A26D2B" },
      minHeight: "35px",
      height: "35px",
      fontSize: "12px",
    }),
    valueContainer: (provided) => ({
      ...provided,
      padding: "0 8px",
      height: "38px",
    }),
    input: (provided) => ({
      ...provided,
      margin: "0px",
    }),
    indicatorsContainer: (provided) => ({
      ...provided,
      height: "38px",
    }),
    menu: (provided) => ({
      ...provided,
      zIndex: 9999,
      fontSize: "12px",
    }),
    menuPortal: (base) => ({ ...base, zIndex: 9999 }),
  };

  const inputRef = useRef(null);

  useEffect(() => {
    if (autoFocus && inputRef.current) {
      inputRef.current.focus();
    }
  }, [autoFocus]);

  const isDate = type === "date";

  // ---- Date helpers ----------------------------------------------------
  // Open the native calendar popup
  const openPicker = (e) => {
    try {
      e.target.showPicker?.();
    } catch (err) {
      // showPicker can throw if not triggered by user gesture; safe to ignore
    }
  };

  // Block all manual typing in date fields, but allow Tab for navigation
  const handleDateKeyDown = (e) => {
    if (e.key === "Tab") return;
    e.preventDefault();
    // Let Enter / Space / ArrowDown open the calendar for keyboard users
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
      openPicker(e);
    }
    if (typeof onKeyDown === "function") onKeyDown(e);
  };

  const blockEvent = (e) => e.preventDefault();

  const handleChange = (e) => {
    if (isDate) {
      const val = e.target.value;
      // Safety net: ignore values whose year has more than 4 digits
      // (format is YYYY-MM-DD; year part is before the first "-")
      if (val) {
        const year = val.split("-")[0];
        if (year.length > 4) return;
      }
    }

    onChange(e);
    if (nextRef && e.target.value) {
      nextRef.current?.focus();
    }
  };
  // ----------------------------------------------------------------------

  return (
    <div className="input-field-container-sales">
      <div className="select-container-sales">
        {label && <label className="floating-label-sales">{label}</label>}
        {type === "select" ? (
          allowCustomInput ? (
            <CreatableSelect
              name={name}
              options={options}
              placeholder={placeholder || "Select or type"}
              isDisabled={readOnly}
              autoFocus={autoFocus}
              onKeyDown={onKeyDown}
              value={
                value && typeof value === "string"
                  ? { label: value, value }
                  : options.find((opt) => opt.value === value) || null
              }
              onChange={(selectedOption) =>
                onChange({
                  target: {
                    name,
                    value: selectedOption ? selectedOption.value : "",
                  },
                })
              }
              onCreateOption={(inputValue) => {
                onChange({
                  target: {
                    name,
                    value: inputValue,
                  },
                });

                if (typeof onKeyDown === "function") {
                  onKeyDown({
                    key: "Enter",
                    value: inputValue,
                  });
                }
              }}
              styles={customStyles}
              menuPortalTarget={document.body}
              isClearable
              isSearchable
              formatCreateLabel={(inputValue) => `Add "${inputValue}"`}
            />
          ) : (
            <Select
              name={name}
              options={options}
              placeholder={placeholder || "Select"}
              isDisabled={readOnly}
              autoFocus={autoFocus}
              value={
                value && typeof value === "string"
                  ? options.find((opt) => opt.value === value)
                  : null
              }
              onChange={(selectedOption) =>
                onChange({
                  target: {
                    name,
                    value: selectedOption ? selectedOption.value : "",
                  },
                })
              }
              styles={customStyles}
              menuPortalTarget={document.body}
              isClearable
              isSearchable
            />
          )
        ) : type === "file" ? (
          <input
            className="styled-input-sales file-input"
            type="file"
            name={name}
            accept="image/*"
            onChange={onChange}
            required={required}
            disabled={readOnly}
            autoFocus={autoFocus}
          />
        ) : (
          <input
            className="styled-input-sales"
            type={type}
            name={name}
            placeholder={placeholder}
            value={value}
            readOnly={readOnly}
            onChange={handleChange}
            required={required}
            // Date-specific restrictions
            min={isDate ? min || DATE_MIN : min}
            max={isDate ? max || DATE_MAX : max}
            onKeyDown={isDate ? handleDateKeyDown : onKeyDown}
            onPaste={isDate ? blockEvent : undefined}
            onDrop={isDate ? blockEvent : undefined}
            onClick={isDate ? openPicker : undefined}
            onFocus={isDate ? openPicker : undefined}
            autoComplete={isDate ? "off" : undefined}
            autoFocus={autoFocus}
            ref={inputRef}
          />
        )}
      </div>
    </div>
  );
};

export default InputField;