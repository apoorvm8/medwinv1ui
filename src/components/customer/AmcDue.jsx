import React, {Fragment, useEffect, useState} from 'react'
import { useSelector, useDispatch } from 'react-redux';
import {reset} from '../../features/customer/customerSlice';
import {customerAction$, getCustomers$} from '../../features/customer/customerThunk';
import { DataGrid} from '@mui/x-data-grid';
import {Card, CardHeader, CardContent, Button, TextField, Box, Divider, Tooltip, IconButton, Typography } from '@mui/material';
import {styles, CustomToolbar} from './../shared/CustomToolbar';
import {DatePicker, LocalizationProvider} from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs from 'dayjs';
import LockIcon from '@mui/icons-material/Lock';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import CheckIcon from '@mui/icons-material/Check';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import {toast} from 'react-toastify';
import ConfirmDialog from '../shared/ConfirmDialog';
import ColorLegend from '../shared/ColorLegend';

// The services whose dates show under the customer's own in the Install DT and AMC DT columns, in
// this order and colour. The customer's own dates keep the normal text colour.
const services = [
  {key: 'customer_backup', label: 'Web Backup', color: 'blue'},
  {key: 'e_invoice', label: 'E-Invoice', color: 'green'},
  {key: 'customer_stock_access', label: 'Stock Access', color: '#b58900'}, // dark yellow: plain yellow can't be read on white
];

const dateLegend = [{label: 'Customer', color: 'text.primary'}, ...services];

// Marks the AMC dates inside the searched range: the reason a customer is listed.
const inRangeHighlight = {backgroundColor: '#ffe3e3', borderRadius: '3px', padding: '0 3px', margin: '0 -3px'};

// The date range sits above the grid: on phones one date per line with the two buttons below,
// from sm the two dates side by side, and from md everything on one row.
const dateFieldSx = {gridColumn: {xs: 'span 2', sm: 'auto'}};

// A customer with all three services has four lines of dates, more than a default row fits.
const getRowHeight = ({model}) => (services.every((service) => model[service.key]) ? 'auto' : null);

const AmcDue = () => {
    const {isLoading} = useSelector(state => state.customer);
    const {user} = useSelector(state => state.auth);
    const dispatch = useDispatch();
    const [stateRows, setStateRows] = useState([])
    const [pageSize, setPageSize] = useState(10);
    const [pageCount, setPageCount] = useState(0);
    const [page, setPage] = useState(0);
    const [quickFilter, setQuickFilter] = useState('');
    const [totalRecords, setTotalRecords] = useState(0);
    const [triggerEffect, setTriggerEffect] = useState(0);
    const [tableInfoObj, setTableInfoObj] = useState({per_page: 0, total: 0, to:0, from:0});
    const [startDate, setStartDate] = useState(dayjs().startOf("month"));
    const [endDate, setEndDate] = useState(dayjs().endOf("month"));
    const [sortOrder, setSortOrder] = useState({field: 'acctno', sort: 'desc'})
    const [dateFilter, setDateFilter] = useState({});
    const [loadedRange, setLoadedRange] = useState(null); // the AMC date range of the rows shown
    const [status, setStatus] = useState({value: '-1', text: 'All'});
    const [confirmDialog, setConfirmDialog] = useState(false);
    const [confirmData, setConfirmData] = useState(null);
    const [confirmMsg, setConfirmMsg] = useState('');
    const superUser = process.env.REACT_APP_SUPER_USER;
    const statuses = [
      {value: '-1', text: "All"},
      {value: 'Y', text: "Unlocked"},
      {value: 'N', text: "Locked"},
    ]
  
    useEffect(() => {
      // Make api hit here just to fetch root
      const getCustomers =  async () => {
          const range = {from: startDate.format('YYYY-MM-DD'), to: endDate.format('YYYY-MM-DD')};
          let response = await dispatch(getCustomers$({
            page: page+1,
            pageSize: pageSize,
            quickFilter: quickFilter,
            dateFilter: JSON.stringify({date1: range.from, date2: range.to}),
            sortOrder: JSON.stringify(sortOrder),
            status: JSON.stringify(status)
          })).unwrap();
          
          setStateRows(response.data.customers.data);
          setLoadedRange(range);
          setPageCount((prevRowCountState) =>
            response.data.customers.last_page !== undefined
              ? response.data.customers.last_page
              : prevRowCountState,
          );
          setTotalRecords(response.data.customers.total);
          setTableInfoObj({
            per_page: response.data.customers.per_page,
            total: response.data.customers.total,
            to: response.data.customers.to,
            from: response.data.customers.from
          });
          dispatch(reset());
      }
  
      getCustomers();
      // eslint-disable-next-line
    }, [page, pageSize, quickFilter, triggerEffect, sortOrder, dateFilter, status]);
  
    const updateGrid = (data) => {
      if(data.type === 'page') {
        setPage(data.value - 1);
      }
  
      if(data.type === 'pagesize') {
        const pageFirstItemIndex = pageSize * (page) + 1;
        const newPage = Math.ceil(pageFirstItemIndex / data.value);
        setPageSize(data.value);
        setPage(newPage - 1);
      }
    }

    const searchAmcDue = () => {
      let startDate$ = startDate.format('YYYY-MM-DD');
      let endDate$ = endDate.format('YYYY-MM-DD');
      setPage(0);
      setDateFilter({
        ...dateFilter,
        stateDate: startDate$,
        endDate: endDate$
      })
    }

    // Back to what the page opens with: the current month, from page 1.
    const clearAmcDue = () => {
      setStartDate(dayjs().startOf("month"));
      setEndDate(dayjs().endOf("month"));
      setPage(0);
      setDateFilter({});
    }

    const refreshGrid = () => {
      setTriggerEffect(Math.random().toString(36)); // We want to run useeffect to reload the datatable
    }
  
    const onSortChange = (e) => {
      setSortOrder(e[0]);
      setPage(0);
    }

    const onFilterChange = (e) => {
      setQuickFilter(e.quickFilterValues.join(' '));
      setPage(0);
    }  

    const onStatusChange = (newStatus) => {
      setStatus({
        ...status,
        ...newStatus
      })
    }

    const customerAction = (actionType, row) => {
      setConfirmMsg(`Are you sure want to ${row.activestatus === 'Y' ? 'lock' : 'unlock'} account ${row.acctno} ?`);
      setConfirmData({
        actionType: actionType,
        row: row
      });
      setConfirmDialog(true);
    }

    const handleCloseConfirmDialog = async (data) => {
      setConfirmDialog(false);
      if(typeof data === 'object') {
        toast.dismiss();
        try {
          const response = await dispatch(customerAction$({
            actionType: data.actionType,
            acctno: data.row.acctno
          })).unwrap();
          toast.success(response.msg);
          refreshGrid();
        } catch(error) {
          toast.error(error);
          refreshGrid();
        }
        dispatch(reset());
      }

      setConfirmData(null);
      setConfirmMsg('');
    }

    const canLockCustomers = user?.role === superUser || (
      user?.permissions.includes('customer_master_view') &&
      user?.permissions.includes('customer_master_lock')
    );

    // The dates come as DD/MM/YYYY; compare them with the range as YYYY-MM-DD.
    const isInLoadedRange = (date) => {
      if (!date || !loadedRange) {
        return false;
      }
      const isoDate = date.split('/').reverse().join('-');
      return isoDate >= loadedRange.from && isoDate <= loadedRange.to;
    }

    // One line per date: the customer's own, then each service the customer has. With
    // highlightInRange, the dates inside the searched range are marked.
    const renderDates = (row, customerField, serviceField, highlightInRange) => {
      const lines = [
        {key: 'customer', date: row[customerField]},
        ...services
          .filter((service) => row[service.key])
          .map((service) => ({key: service.key, date: row[service.key][serviceField], color: service.color})),
      ];

      return (
        <p>
          {lines.map((line, index) => (
            <Fragment key={line.key}>
              {index > 0 && <br/>}
              <span style={{color: line.color, ...(highlightInRange && isInLoadedRange(line.date) ? inRangeHighlight : {})}}>{line.date}</span>
            </Fragment>
          ))}
        </p>
      );
    }

    const columns = [
      {
        field: 'sno' , 
        headerName: 'S.No',
        filterable: false,
        sortable: false,
        renderCell: (index) => (pageSize * page) + index.api.getRowIndex(index.row.acctno) + 1,
        width: 55,
        renderHeader: () => <strong>S.No</strong>
      },
      {
        headerName: 'Ref',
        field: 'softref',
        width: 55,
        sortingOrder: ['asc', 'desc'],
        renderHeader: () => <strong>Ref</strong>,
        renderCell: (params) => params.value ? String(params.value).slice(0, 4) : ''
      },
      {
        headerName: 'Actions',
        field: 'action',
        width: 90,
        align: 'center',
        headerAlign: 'center',
        sortable: false,
        renderHeader: () => <strong>Actions</strong>,
        renderCell: (params) => {
          return canLockCustomers ? (
            <Tooltip title={params.row.activestatus === 'Y' ? `Lock ${params.row.acctno}` : `Unlock ${params.row.acctno}`}>
              <IconButton sx={{color: params.row.activestatus === 'Y' ? '#28a745' : '#dc3545'}} onClick={() => customerAction('lock', params.row)}>
                {
                  params.row.activestatus === 'Y' ? (
                    <LockOpenIcon/>
                  ) : (
                    <LockIcon/>
                  )
                }
              </IconButton>
            </Tooltip>
          ) : null;
        }
      },
      {
        headerName: 'C_ID',
        field: 'acctno',
        width: 80,
        sortingOrder: ['asc', 'desc'],
        renderHeader: () => <strong>C_ID</strong>
      },
      { 
        field: 'subdesc', headerName: 'Name', width: 200,
        cellClassName: 'wrap-text cell-font-size',
        sortingOrder: ['desc', 'asc'],
        renderHeader: () => <strong>Name</strong>
      },
      {
        field: 'address',
        width: 280,
        sortable: false,
        headerName: 'Address',
        cellClassName: 'wrap-text cell-font-size',
        renderHeader: () => <strong>Address</strong>,
        renderCell : (params) => {
          return (
            <span>{params.row.subadd1} {params.row.subadd2} {params.row.subadd3}</span>
            )
          }
       },
      { 
        field: 'subphone', width: 200,
        headerName: 'Phones',
        cellClassName: 'cell-font-size',
        sortable: false,
        renderHeader: () => <strong>Phones</strong>
      },
      { 
        field: 'installdate', width: 150,
        cellClassName: 'cell-bold',
        headerName: "Install Dt",
        sortingOrder: ['desc', 'asc'],
        renderHeader: () => <strong>Install DT</strong>,
        renderCell: (params) => renderDates(params.row, 'installdate', 'install_date', false)
      },
      { 
        field: 'nextamcdate', width: 150,
        cellClassName: 'cell-bold',
        sortingOrder: ['desc', 'asc'],
        headerName: 'Next Amc Dt',
        renderHeader: () => <strong>AMC DT</strong>,
        renderCell: (params) => renderDates(params.row, 'nextamcdate', 'next_amc_date', true)
      },
      { 
        field: 'amcamount',
        headerName: 'AMC Amt',
        sortingOrder: ['desc', 'asc'],
        renderHeader: () => <strong>AMC Amt</strong>
      },
    ];


  if(!user) {
    return null;
  }

  return (
    <Fragment>
        <Card>
          <CardHeader title="AMC DUE"> 
          </CardHeader>
          <Divider/>
          <Box sx={{
            mt: 3,
            mx: 'auto',
            px: 2,
            maxWidth: {sm: 560, md: 'none'},
            display: 'grid',
            gridTemplateColumns: {xs: '1fr 1fr', md: 'repeat(2, 200px) auto auto'},
            justifyContent: 'center',
            alignItems: 'center',
            gap: 2,
          }}>
                <LocalizationProvider dateAdapter={AdapterDayjs}>
                    <DatePicker
                        label="Start Date"
                        inputFormat='DD/MM/YYYY'
                        openTo="day"
                        views={['year', 'month', 'day']}
                        value={startDate}
                        onChange={(newValue) => {
                            setStartDate(newValue);
                            // The range can't end before it starts: End Date moves to the end of that month.
                            if (newValue && newValue.isAfter(endDate, 'day')) {
                                setEndDate(newValue.endOf('month'));
                            }
                        }}
                        renderInput={(params) => <TextField {...params} size="small" fullWidth sx={dateFieldSx} inputProps={{...params.inputProps, readOnly: true}} />}
                        />
                    <DatePicker
                        label="End Date"
                        openTo="day"
                        inputFormat='DD/MM/YYYY'
                        views={['year', 'month', 'day']}
                        minDate={startDate}
                        value={endDate}
                        onChange={(newValue) => {
                            setEndDate(newValue);
                        }}
                        renderInput={(params) => <TextField {...params} size="small" fullWidth sx={dateFieldSx} inputProps={{...params.inputProps, readOnly: true}} />}
                        />
                </LocalizationProvider>
                <Button onClick={searchAmcDue} variant="contained" startIcon={<SearchIcon/>} sx={{height: 40}}>Search</Button>
                <Button onClick={clearAmcDue} variant="outlined" startIcon={<ClearIcon/>} sx={{height: 40}}>Clear</Button>
           </Box>
          <CardContent>
            <ColorLegend items={dateLegend}>
              <Box sx={{display: 'flex', alignItems: 'center', gap: 1}}>
                <Box sx={{width: 20, height: 12, borderRadius: '3px', bgcolor: inRangeHighlight.backgroundColor}}/>
                <Typography variant="body2">AMC date in range</Typography>
              </Box>
            </ColorLegend>
            <DataGrid
            sx={[styles.wrapText, styles.cellFontSize, styles.cellBold, styles.headerBold]}
            rows={stateRows}
            getRowId={(row) => row.acctno}
            getRowHeight={getRowHeight}
            rowCount={totalRecords}
            loading={isLoading}
            columns={columns}
            autoHeight={true}
            page={page}
            pageSize={pageSize}
            hideFooterSelectedRowCount
            density='comfortable'
            paginationMode="server"
            sortingMode="server"
            disableColumnMenu={true}
            showColumnRightBorder={true}
            showCellRightBorder={true}
            onFilterModelChange={onFilterChange}
            onSortModelChange={onSortChange}
            components={{
              Footer: CustomToolbar,
              // Header: CustomPagination,
              Toolbar: CustomToolbar
            }}
            componentsProps={{ 
              // header: { justifyContent: 'flex-end', page, pageSize, pageCount, updateGrid: updateGrid},
              footer: { justifyContent: 'space-around', page, pageSize, pageCount, updateGrid: updateGrid, refreshGrid, status, statuses, onStatusChange, tableInfoObj},
              toolbar: { justifyContent: 'space-around', page, pageSize, pageCount, updateGrid: updateGrid, refreshGrid, status, statuses, onStatusChange, tableInfoObj}
            }}
            />
          </CardContent>
        </Card>
        {confirmDialog &&
          (
            <ConfirmDialog
              icon={<CheckIcon/>}
              msg={confirmMsg}
              color={'success'}
              yesText={'Yes'}
              noText={'No'}
              closeConfirmDialog={handleCloseConfirmDialog}
              open={confirmDialog}
              confirmData={confirmData}
            />
          )
        }
    </Fragment>
  )
}

export default AmcDue;
