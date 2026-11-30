import {Box, FormControl, IconButton, MenuItem, Pagination, Select, Tooltip, Typography, useMediaQuery} from '@mui/material';
import {GridToolbarColumnsButton, GridToolbarQuickFilter} from '@mui/x-data-grid';
import React, {Fragment} from 'react'
import RefreshSharpIcon from '@mui/icons-material/RefreshSharp';

// On phones (below sm) the controls wrap into a few centred lines, with the page numbers and the
// search on lines of their own. From sm up the toolbar is the one row it always was, and when the
// grid is too narrow for that row (tablets, small laptops) the controls wrap instead of squashing.
const labelledSelectSx = {display: {xs: 'flex', sm: 'block'}, alignItems: 'center'};
const labelSx = {display: 'inline-block', pt: {xs: 0, sm: '.8rem'}, fontSize: {xs: '.875rem', sm: '1rem'}};
const selectSx = {m: {xs: '0 0 0 .5rem', sm: '.5rem'}, minWidth: 50};

const CustomToolbar = ({justifyContent, page, pageSize, pageCount, updateGrid, refreshGrid = null, statuses = null, onStatusChange = null, status = null, tableInfoObj = null}) => {
    const isPhone = useMediaQuery((theme) => theme.breakpoints.down('sm'), {noSsr: true});

    return (
      <Fragment>
        <Box
          sx={{
            display: 'flex',
            justifyContent: {xs: 'center', sm: justifyContent},
            flexWrap: 'wrap',
            '& > *': {flexShrink: 0},
            alignItems: {xs: 'center', sm: 'normal'},
            columnGap: {xs: '.75rem', sm: 0},
            rowGap: '.25rem',
            p: {xs: '.5rem .5rem 0', sm: 0},
          }}>
          <GridToolbarColumnsButton/>
          {
            refreshGrid && (
              <Tooltip title={"Refresh"}>
                <IconButton onClick={refreshGrid}>
                    <RefreshSharpIcon color="primary"/>
                </IconButton>
              </Tooltip>
            )
          }
          {/* <GridToolbarDensitySelector/> */}
          {
            statuses && statuses.length > 0 && (
              <Box sx={labelledSelectSx}>
                <Typography noWrap component="span" sx={labelSx}>
                  Filter By:
                </Typography>
                <FormControl variant="standard" sx={selectSx}>
                  <Select
                    value={JSON.stringify(status)}
                    onChange={(event) => onStatusChange(JSON.parse(event.target.value))}
                  >
                    {statuses.map((status, key) => (
                      <MenuItem key={key} value={JSON.stringify(status)}>{status.text}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>
            )
          }

          <Box sx={labelledSelectSx}>
            <Typography noWrap component="span" sx={{...labelSx, ml: {xs: 0, sm: '2rem'}}}>
              Rows Per Page:
            </Typography>
            <FormControl variant="standard" sx={selectSx}>
              <Select
                value={pageSize}
                onChange={(newPageSize) => updateGrid({type: 'pagesize', value: newPageSize.target.value})}
              >
                <MenuItem value={10}>10</MenuItem>
                <MenuItem value={25}>25</MenuItem>
                <MenuItem value={50}>50</MenuItem>
                <MenuItem value={100}>100</MenuItem>
              </Select>
            </FormControl>
          </Box>
          <Pagination
            sx={{
              pt: {xs: 0, sm: '.5rem'},
              flexBasis: {xs: '100%', sm: 'auto'},
              '& .MuiPagination-ul': {justifyContent: {xs: 'center', sm: 'normal'}},
            }}
            size={isPhone ? 'small' : 'medium'}
            siblingCount={isPhone ? 0 : 1}
            color="primary"
            count={pageCount}
            page={page + 1}
            onChange={(event, value) => updateGrid({type: 'page', value})}
          />
          <GridToolbarQuickFilter
            debounceMs={200}
            sx={{flexBasis: {xs: '100%', sm: 'auto'}}} />
        </Box>
        {
          tableInfoObj && (
            <Box sx={{marginRight: {xs: 0, sm: '2rem'}, display: 'flex', justifyContent: {xs: 'center', sm: 'end'}, py: {xs: '.5rem', sm: 0}}}>
              <b>Showing: {tableInfoObj.from ? tableInfoObj.from : 0}  to {tableInfoObj.to ? tableInfoObj.to : 0} of {tableInfoObj.total} entries</b>
            </Box>
          )
        }
      </Fragment>
    );
  }
  
const styles = {
  wrapText: {
    '.wrap-text': {
      whiteSpace: 'normal !important',
      wordBreak: 'break-all !important'
    }
  },
  cellFontSize: {
    '.cell-font-size': {
      fontSize: '.8rem'
    }
  },
  cellBold: {
    '.cell-bold': {
      fontWeight : 'bold'
    }
  },
  headerBold: {
    '.header-bold': {
      fontWeight: 'bold !important'
    }
  }
}
  
export {styles, CustomToolbar};