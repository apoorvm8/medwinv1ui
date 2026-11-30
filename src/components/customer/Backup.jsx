import React, {Fragment, useEffect, useState} from 'react'
import { useSelector, useDispatch } from 'react-redux';
import {reset} from '../../features/customer/customerSlice';
import {customerAction$, getCustomerBackupAccess$} from '../../features/customer/customerThunk';
import { DataGrid} 
from '@mui/x-data-grid';
import { Tooltip, IconButton, Card, CardContent, CardHeader, Box, Button, MenuItem, TextField, Typography } from '@mui/material';
import {DatePicker, LocalizationProvider} from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs from 'dayjs';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import ColorLegend, {ColorDot} from '../shared/ColorLegend';
import {toast} from 'react-toastify';
import ConfirmDialog from '../shared/ConfirmDialog';
import CheckIcon from '@mui/icons-material/Check';
import {styles, CustomToolbar} from './../shared/CustomToolbar';
import DeleteIcon  from '@mui/icons-material/Delete';
import KeyIcon from '@mui/icons-material/Key';
import LockResetIcon from '@mui/icons-material/LockReset';
import SetCustomerPassword from './customeractions/SetCustomerPassword';
import CreateNewFolderIcon from '@mui/icons-material/CreateNewFolder';

// The Last Backup column's dot: green, orange or red by how many days ago the last backup was.
const backupAges = [
  {label: 'Today or yesterday', color: '#28a745', maxDays: 1},
  {label: '2 to 7 days ago', color: '#fd7e14', maxDays: 7},
  {label: 'Over 7 days ago', color: '#dc3545', maxDays: Infinity},
];
const neverBackedUp = {label: 'Never', color: '#9e9e9e'};

// The periods of the backup filter, each with its first and last day.
const backupPeriods = {
  yesterday: {label: 'Yesterday', days: () => [dayjs().subtract(1, 'day'), dayjs().subtract(1, 'day')]},
  week: {label: 'Last Week', days: () => [dayjs().subtract(6, 'day'), dayjs()]},
  month: {label: 'Last 30 Days', days: () => [dayjs().subtract(29, 'day'), dayjs()]},
  custom: {label: 'Custom Date'},
};

// The last backup's date and time after a coloured dot, with how long ago it was underneath.
const renderLastBackup = (lastBackupAt) => {
  if (!lastBackupAt) {
    return (
      <Box sx={{display: 'flex', alignItems: 'center', gap: 1}}>
        <ColorDot color={neverBackedUp.color}/>
        <Typography variant="body2" sx={{fontWeight: 'bold'}}>{neverBackedUp.label}</Typography>
      </Box>
    );
  }

  const taken = dayjs(lastBackupAt);
  const days = Math.max(0, dayjs().startOf('day').diff(taken.startOf('day'), 'day'));
  let ago = `${days} days ago`;
  if (days === 0) {
    ago = 'Today';
  } else if (days === 1) {
    ago = 'Yesterday';
  }

  return (
    <Box sx={{display: 'flex', alignItems: 'center', gap: 1}}>
      <ColorDot color={backupAges.find((age) => days <= age.maxDays).color}/>
      <Box>
        <Typography variant="body2" sx={{fontWeight: 'bold'}}>{taken.format('DD/MM/YYYY, h:mm A')}</Typography>
        <Typography variant="caption" sx={{display: 'block', color: 'text.secondary'}}>{ago}</Typography>
      </Box>
    </Box>
  );
};

// The From and To dates of a Custom Date backup filter.
const renderDateField = (params) => <TextField {...params} size="small" fullWidth inputProps={{...params.inputProps, readOnly: true}} />;

const Backup = () => {
    const {isLoading} = useSelector(state => state.customer);
    const {user} = useSelector(state => state.auth);

    const dispatch = useDispatch();
    const [stateRows, setStateRows] = useState([])
    const [pageSize, setPageSize] = useState(10);
    const [pageCount, setPageCount] = useState(0);
    const [page, setPage] = useState(0);
    const [status, setStatus] = useState({value: -1, text: 'All'});
    const [quickFilter, setQuickFilter] = useState('');
    const [totalRecords, setTotalRecords] = useState(0);
    const [triggerEffect, setTriggerEffect] = useState(0);
    const [confirmDialog, setConfirmDialog] = useState(false);
    const [confirmData, setConfirmData] = useState(null);
    const [confirmMsg, setConfirmMsg] = useState("");
    const [sortOrder, setSortOrder] = useState({field: 'created_at', sort: 'desc'})
    const [tableInfoObj, setTableInfoObj] = useState({per_page: 0, total: 0, to:0, from:0});
    const [passwordDialog, setPasswordDialog] = useState(false);
    const [customer, setCustomer] = useState(null);
    // The backup filter as picked, and as last searched with (null: every customer).
    const [backupShow, setBackupShow] = useState('all');
    const [backupPeriod, setBackupPeriod] = useState('week');
    const [customFrom, setCustomFrom] = useState(dayjs().subtract(6, 'day'));
    const [customTo, setCustomTo] = useState(dayjs());
    const [backupFilter, setBackupFilter] = useState(null);

    const statuses = [
      {value: -1, text: "All"},
      {value: 1, text: "Active"},
      {value: 0, text: "Inactive"},
    ]
    const superUser = process.env.REACT_APP_SUPER_USER;

    useEffect(() => {
      document.title = 'Backup';
      // Make api hit here just to fetch root
      const getCustomerBackupAccess =  async () => {
        try {
          let response = await dispatch(getCustomerBackupAccess$({
            page: page+1,
            pageSize: pageSize,
            quickFilter: quickFilter,
            status: JSON.stringify(status),
            sortOrder: JSON.stringify(sortOrder),
            backupFilter: backupFilter ? JSON.stringify(backupFilter) : undefined
          })).unwrap();
          
          setStateRows(response.data.backupaccess.data);
          setPageCount((prevRowCountState) =>
            response.data.backupaccess.last_page !== undefined
              ? response.data.backupaccess.last_page
              : prevRowCountState,
          );
          setTotalRecords(response.data.backupaccess.total);
          setTableInfoObj({
            per_page: response.data.backupaccess.per_page,
            total: response.data.backupaccess.total,
            to: response.data.backupaccess.to,
            from: response.data.backupaccess.from
          });
          dispatch(reset());
        } catch(error) {
          toast.dismiss();
          toast.error(error);
        }
      }
  
      getCustomerBackupAccess();
      // eslint-disable-next-line
    }, [page, pageSize, quickFilter, triggerEffect, status, sortOrder, backupFilter]);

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

    const onSortChange = (e) => {
      setSortOrder(e[0]);
      setPage(0);
    }

    const customerAction = async (actionType, row) => {
      setConfirmMsg("");
      setConfirmData(null);
  
      if(actionType === "backupaccess") {
        setConfirmMsg(`Are you sure want to ${row.active ? 'disable' : 'enable'} backup access for account ${row.acctno} ?`);
        setConfirmDialog(true);
      }

      if(actionType === "backupdelete") {
        setConfirmMsg(`Deleting this will also delete the backup folder of customer ${row.acctno} inside customerbackups folder. Please click yes to confirm.`);
        setConfirmDialog(true);
      }

      if(actionType === 'updatepassword') {
        setCustomer(row);
        setPasswordDialog(true);
        return;
      }

      if(actionType === 'createotherfolder') {
        setConfirmMsg(`Are you sure want to create other folder for account ${row.acctno} ? If you select Yes, then a folder
        with the name other will be created inside this customer's backup folder.`)
        setConfirmDialog(true);
      }
  
      setConfirmData({
        actionType: actionType,
        row: row
      })
    }

    const handleCloseConfirmDialog = async (confirmData) => {
      // Dispatch delete function
      setConfirmDialog(false);
      if(typeof confirmData === 'object') {
        toast.dismiss();
        try {
          const response = await dispatch(customerAction$({
            actionType: confirmData.actionType,
            acctno: confirmData.row.acctno,
            sourceId: confirmData.row.id
          })).unwrap();
          toast.success(response.msg);
          setTriggerEffect(Math.random().toString(36)); // We want to run useeffect to reload the datatable
          setConfirmData(null);
          setConfirmMsg("");
        } catch(error) {
          toast.error(error);
          setConfirmData(null);
          setConfirmMsg("");
        }
        dispatch(reset());
      } else {
        setConfirmData(null);
        setConfirmMsg("");
      }
    }

    const handleClosePasswordDialog = (res) => {
      setPasswordDialog(false);
      if(res) {
        refreshGrid();
      }
    }

    const refreshGrid = () => {
      setTriggerEffect(Math.random().toString(36)); // We want to run useeffect to reload the datatable
    }

    const onStatusChange = (newStatus) => {
      setStatus({
        ...status,
        ...newStatus
      })
    }

    const onFilterChange = (e) => {
      setQuickFilter(e.quickFilterValues.join(' '));
      setPage(0);
    }

    const searchBackups = () => {
      if (backupShow === 'all') {
        setBackupFilter(null);
      } else {
        let [from, to] = backupPeriod === 'custom' ? [customFrom, customTo] : backupPeriods[backupPeriod].days();
        if (from.isAfter(to)) {
          [from, to] = [to, from];
        }
        setBackupFilter({show: backupShow, from: from.format('YYYY-MM-DD'), to: to.format('YYYY-MM-DD')});
      }
      setPage(0);
    }

    // Back to every customer.
    const clearBackups = () => {
      setBackupShow('all');
      setBackupPeriod('week');
      setCustomFrom(dayjs().subtract(6, 'day'));
      setCustomTo(dayjs());
      setBackupFilter(null);
      setPage(0);
    }

  const columns = [
    {
      field: 'sno' , 
      headerName: 'S.No',
      filterable: false,
      sortable: false,
      renderCell: (index) => (pageSize * page) + index.api.getRowIndex(index.row.id) + 1,
      width: 55,
      renderHeader: () => <strong>S.No</strong>
    },
    {
      field: 'action',
      headerName: 'Action',
      width: 120,
      align: 'left',
      headerAlign: 'left',
      sortable: false,
      cellClassName: 'wrap-text',
      renderHeader: () => <strong>Actions</strong>,
      renderCell: (params) => {
        let backupAccessStatus = params.row.active;
        let hasSetPassword = params.row.hasSetPassword;
        return (
          <Fragment>
            <Fragment>
              {
                user?.role === superUser || user?.permissions.includes('customer_backup_toggle') ? (
                  <Tooltip title={`${backupAccessStatus ? 'Disable' : 'Enable'} Backup Access for ${params.row.acctno}`}>
                    <IconButton sx={{color: backupAccessStatus ? '#28a745' : '#dc3545'}} onClick={() => customerAction('backupaccess', params.row)}>
                      <span style={{fontWeight: 'bold', fontSize: '19px'}}>B</span>
                    </IconButton>
                  </Tooltip>
                ) : null
              }
            </Fragment>
            <Fragment>
              {
                user?.role === superUser || user?.permissions.includes('customer_backup_toggle') ? (
                  <Tooltip title={`${hasSetPassword ? 'Reset' : 'Set'} Password for ${params.row.acctno} for customer login`}>
                    <IconButton sx={{color: 'black'}} onClick={() => customerAction('updatepassword', params.row)}>
                      {hasSetPassword ? (<LockResetIcon/>) : (<KeyIcon/>)}
                    </IconButton>
                  </Tooltip>
                ) : null
              }
            </Fragment>
          </Fragment>
        )
      }
    },
    {
      field: 'acctno',
      width: 80,
      headerName: 'C_ID',
      sortingOrder: ['desc', 'asc'],
      renderHeader: () => <strong>C_ID</strong>
    },
    { 
      field: 'subdesc', headerName: 'Name', width: 250,
      cellClassName: 'wrap-text cell-font-size',
      sortingOrder: ['desc', 'asc'],
      renderHeader: () => <strong>Name</strong>
    },
    {
      field: 'last_backup_at', width: 200, headerName: 'Last Backup',
      sortingOrder: ['asc', 'desc'],
      renderHeader: () => <strong>Last Backup</strong>,
      renderCell: (params) => renderLastBackup(params.value)
    },
    { 
      field: 'install_date', width: 120, headerName: "Install Dt",
      cellClassName: 'cell-bold',
      sortingOrder: ['desc', 'asc'],
      renderHeader: () => <strong>Install DT</strong>
    },
    { 
      field: 'next_amc_date', width: 120, headerName: 'AMC DT',
      cellClassName: 'cell-bold',
      sortingOrder: ['desc', 'asc'],
      renderHeader: () => <strong>AMC DT</strong>
    },
    { 
      field: 'remarks', width: 250, headerName: 'Remarks',
      cellClassName: 'wrap-text cell-font-size cell-bold',
      sortable: false,
      renderHeader: () => <strong>Remarks</strong>
    },
    { 
      field: 'created_at', width: 200, cellClassName: 'cell-bold', headerName: 'Created On',
      sortingOrder: ['asc', 'desc'],
      renderHeader: () => <strong>Created On</strong>
    },
  ];

  if(user && user.role === process.env.REACT_APP_SUPER_USER) {
    columns.splice(1, 0, {
      field: 'admin_action',
      headerName: 'Admin',
      width: 100,
      align: 'left',
      headerAlign: 'left',
      sortable: false,
      cellClassName: 'wrap-text',
      renderHeader: () => <strong>Admin</strong>,
      renderCell: (params) => {
        return (
          <Fragment>
            <Tooltip title={`Delete Backup Access for ${params.row.acctno}`}>
              <IconButton sx={{color: '#dc3545'}} onClick={() => customerAction('backupdelete', params.row)}>
                  <DeleteIcon/>
              </IconButton>
            </Tooltip>
            {
              params.row.hasOtherFolder ? null : (
                <Tooltip title={`Create other folder for ${params.row.acctno}`}>
                  <IconButton sx={{color: '#f3b51c'}} onClick={() => customerAction('createotherfolder', params.row)}>
                      <CreateNewFolderIcon/>
                  </IconButton>
                </Tooltip>
              )
            }
          </Fragment>
        )
      }
    });
  }

  if(!user) {
    return null;
  }

  return (
    <Fragment>
      <Card>
        <CardHeader title='Cloud Backup'></CardHeader>
        <Box sx={{px: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1, color: 'text.secondary'}}>
          <InfoOutlinedIcon fontSize="small"/>
          <Typography variant="body2">Last backup is evaluated from the currentyear folder.</Typography>
        </Box>
        {/* Phones: two fields per line. From md: one row. */}
        <Box sx={{
          mt: 2,
          mx: 'auto',
          px: 2,
          maxWidth: {sm: 560, md: 'none'},
          display: 'grid',
          gridTemplateColumns: {xs: '1fr 1fr', md: `repeat(${backupPeriod === 'custom' ? 4 : 2}, 180px) auto auto`},
          justifyContent: 'center',
          alignItems: 'center',
          gap: 2,
        }}>
          <TextField select size="small" label="Show" value={backupShow} onChange={(event) => setBackupShow(event.target.value)}>
            <MenuItem value="all">All customers</MenuItem>
            <MenuItem value="taken">Took backup</MenuItem>
            <MenuItem value="missing">No backup</MenuItem>
          </TextField>
          <TextField select size="small" label="In" value={backupPeriod} disabled={backupShow === 'all'} onChange={(event) => setBackupPeriod(event.target.value)}>
            {Object.entries(backupPeriods).map(([value, period]) => (
              <MenuItem key={value} value={value}>{period.label}</MenuItem>
            ))}
          </TextField>
          {
            backupPeriod === 'custom' && (
              <LocalizationProvider dateAdapter={AdapterDayjs}>
                <DatePicker label="From" inputFormat="DD/MM/YYYY" disableFuture disabled={backupShow === 'all'}
                  value={customFrom} onChange={setCustomFrom} renderInput={renderDateField}/>
                <DatePicker label="To" inputFormat="DD/MM/YYYY" disableFuture disabled={backupShow === 'all'}
                  value={customTo} onChange={setCustomTo} renderInput={renderDateField}/>
              </LocalizationProvider>
            )
          }
          <Button onClick={searchBackups} variant="contained" startIcon={<SearchIcon/>} sx={{height: 40}}>Search</Button>
          <Button onClick={clearBackups} variant="outlined" startIcon={<ClearIcon/>} sx={{height: 40}}>Clear</Button>
        </Box>
        <CardContent>
          <ColorLegend items={[...backupAges, neverBackedUp]}/>
          <DataGrid
          sx={[styles.wrapText, styles.cellFontSize, styles.cellBold, styles.headerBold]}
          rows={stateRows}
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
            footer: { justifyContent: 'space-around', page, pageSize, pageCount, updateGrid: updateGrid, refreshGrid, statuses, onStatusChange, status, tableInfoObj},
            toolbar: { justifyContent: 'space-around', page, pageSize, pageCount, updateGrid: updateGrid, refreshGrid, statuses, onStatusChange, status, tableInfoObj},
          }}
          />
        </CardContent>
      </Card>
         {confirmDialog && 
            (
                <ConfirmDialog 
                    icon={<CheckIcon/>}
                    msg={confirmMsg}
                    color={"success"}
                    yesText={"Yes"}
                    noText={"No"}
                    closeConfirmDialog={handleCloseConfirmDialog}
                    open={confirmDialog}
                    confirmData={confirmData}
                />
            )
        }
         {passwordDialog && 
            (
                <SetCustomerPassword 
                    icon={<CheckIcon/>}
                    closePasswordDialog={handleClosePasswordDialog}
                    open={passwordDialog}
                    customer={customer}
                />
            )
        }
    </Fragment>
  )
}

export default Backup;