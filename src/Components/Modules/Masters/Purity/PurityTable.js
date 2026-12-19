import React, { useEffect, useState } from 'react';
import axios from 'axios';
import DataTable from '../../../Pages/InputField/TableLayout';
import { FaEdit, FaTrash } from 'react-icons/fa';
import { Row, Col } from 'react-bootstrap';
import baseURL from '../../../../Url/NodeBaseURL';

const RepairsTable = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  // Load purity records
  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await axios.get(`${baseURL}/purity`);
        setData(response.data);
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Delete a purity record
  const handleDelete = async (id) => {
    const isConfirmed = window.confirm(
      'Are you sure you want to delete this purity?'
    );
    if (!isConfirmed) return;

    try {
      await axios.delete(`${baseURL}/purity/${id}`);
      setData((prev) => prev.filter((item) => item.purity_id !== id));
      alert('Purity Deleted Successfully');
    } catch (error) {
      console.error('Error deleting record:', error);
      alert(error.response?.data?.message || 'Failed to delete purity');
    }
  };

  const columns = React.useMemo(
    () => [
      {
        Header: 'Sr. No.',
        Cell: ({ row }) => row.index + 1,
      },
      { Header: 'Name', accessor: 'name' },
      { Header: 'Metal', accessor: 'metal' },
      { Header: 'Purity Percentage', accessor: 'purity_percentage' },
      { Header: 'Purity', accessor: 'purity' },
      { Header: 'URD Purity', accessor: 'urd_purity' },
      { Header: 'DESC', accessor: 'desc' },
      { Header: 'Old Purity Desc', accessor: 'old_purity_desc' },
      { Header: 'Cut Issue', accessor: 'cut_issue' },
      { Header: 'Skin Print', accessor: 'skin_print' },
      {
        Header: 'Action',
        Cell: ({ row }) => (
          <div>
            <button className="edit-btn edit-button">
              <FaEdit />
            </button>
            <button
              className="delete-btn delete-button"
              onClick={() => handleDelete(row.original.purity_id)}
            >
              <FaTrash />
            </button>
          </div>
        ),
      },
    ],
    []
  );

  return (
    <div className="main-container">
      <div className="customers-table-container">
        <Row className="mb-3">
          <Col className="d-flex justify-content-between align-items-center">
            <h3>Purity</h3>
          </Col>
        </Row>
        {loading ? (
          <div>Loading...</div>
        ) : (
          <DataTable columns={columns} data={data} />
        )}
      </div>
    </div>
  );
};

export default RepairsTable;