import React from 'react';
import {Box, Typography} from '@mui/material';

/** A small round dot in one colour. */
export const ColorDot = ({color}) => (
  <Box sx={{width: 10, height: 10, borderRadius: '50%', bgcolor: color, flexShrink: 0}}/>
);

/**
 * A centred row of coloured dots with their labels, explaining the colours a grid uses.
 *   items: [{label, color}]
 *   children: further entries, shown after the dots
 */
const ColorLegend = ({items, children}) => (
  <Box sx={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: 3, rowGap: 1, mb: 2}}>
    {items.map((item) => (
      <Box key={item.label} sx={{display: 'flex', alignItems: 'center', gap: 1}}>
        <ColorDot color={item.color}/>
        <Typography variant="body2">{item.label}</Typography>
      </Box>
    ))}
    {children}
  </Box>
);

export default ColorLegend;
