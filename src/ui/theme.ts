import { createTheme } from "@mui/material/styles";
export const colors = {
  primary: "#064BA7",
  secondary: "#96C5F9",
  navy: "#082C5C",
  light: "#EAF3FF",
  background: "#F5F7FB",
  white: "#FFFFFF",
  text: "#172B4D",
  muted: "#64748B",
  border: "#E1E8F0",
  success: "#16845B",
  warning: "#D97706",
  error: "#DC2626",
};
export const theme = createTheme({
  palette: {
    primary: { main: colors.primary },
    secondary: { main: colors.secondary, contrastText: colors.navy },
    background: { default: colors.background, paper: colors.white },
    text: { primary: colors.text, secondary: colors.muted },
    divider: colors.border,
    success: { main: colors.success },
    warning: { main: colors.warning },
    error: { main: colors.error },
  },
  typography: {
    fontFamily: "Inter, 'Segoe UI', system-ui, sans-serif",
    h4: { fontWeight: 750, letterSpacing: "-0.045em" },
    h5: { fontWeight: 720, letterSpacing: "-0.03em" },
    h6: { fontWeight: 720, letterSpacing: "-0.02em" },
    button: { fontWeight: 650, textTransform: "none" },
  },
  shape: { borderRadius: 10 },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { minHeight: 40, borderRadius: 8 } },
    },
    MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 8 } } },
    MuiPaper: { defaultProps: { elevation: 0 } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 12 } } },
    MuiCssBaseline: {
      styleOverrides: {
        body: { margin: 0 },
        a: { color: "inherit" },
        svg: { verticalAlign: "middle" },
      },
    },
  },
});
