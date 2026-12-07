import { createTheme, responsiveFontSizes } from '@mui/material';

import { DISENO } from '../constants/diseno';

let theme = createTheme({
  palette: {
    primary: {
      main: DISENO.azulMarino,
    },
    text: {
      primary: DISENO.texto,
      secondary: DISENO.textoSecundario,
    },
  },
  typography: {
    fontFamily: '"Avenir",Helvetica,sans-serif',
    button: {
      textTransform: 'none',
      fontWeight: 600,
    },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 999,
        },
      },
    },
    MuiTextField: {
      defaultProps: {
        InputProps: {
          sx: {
            borderRadius: 12,
            height: 50,
            background: 'common.white'
          },
        },
      },
      styleOverrides: {
        root: {
          borderRadius: 12,
          height: 50,
          backgroundColor: 'common.white',
          '& .MuiOutlinedInput-root': {
            backgroundColor: 'common.white'
          }
        }
      }
    },
    MuiInput: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          height: 50,
          backgroundColor: 'common.white'
        }
      }
    },
    MuiChip: {
      styleOverrides: {
        outlined: {
          backgroundColor: 'common.white'
        }
      }
    }
  },
});

theme = responsiveFontSizes(theme);

export default theme;
