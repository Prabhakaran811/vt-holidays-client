import { createTheme } from "@mui/material/styles";
import type {} from "@mui/x-data-grid/themeAugmentation";
export const colors = {
  primary: "#0864d8",
  secondary: "#93c5fd",
  navy: "#102a4b",
  light: "#e8f3ff",
  background: "#eef3fa",
  white: "#ffffff",
  text: "#142238",
  muted: "#56677d",
  border: "#dbe3ef",
  success: "#16845b",
  warning: "#b96b08",
  error: "#cc293e",
};

const glass = {
  backgroundColor: "rgba(255, 255, 255, 0.72)",
  backgroundImage:
    "linear-gradient(150deg, rgba(255,255,255,.42), rgba(255,255,255,.08))",
  border: "1px solid rgba(255,255,255,.9)",
  boxShadow:
    "0 8px 28px rgba(35,65,111,.08), inset 0 1px 0 rgba(255,255,255,.85)",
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
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
    h4: { fontWeight: 760, letterSpacing: "-0.045em" },
    h5: { fontWeight: 730, letterSpacing: "-0.035em" },
    h6: { fontWeight: 680, letterSpacing: "-0.025em" },
    button: { fontWeight: 650, textTransform: "none" },
  },
  shape: { borderRadius: 16 },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          minHeight: 38,
          borderRadius: 999,
          paddingInline: 16,
          transition: "background-color .18s ease, box-shadow .18s ease",
        },
        containedPrimary: {
          backgroundImage: "linear-gradient(180deg, #2083f4, #0864d8)",
          boxShadow: "0 4px 12px #0b64d529, inset 0 1px 0 #ffffff40",
          "&:hover": {
            backgroundImage: "linear-gradient(180deg, #1873e8, #0759c4)",
          },
          "&.Mui-disabled": { backgroundImage: "none", boxShadow: "none" },
        },
        outlined: {
          borderColor: "#d0daea",
          backgroundColor: "#ffffff70",
          "&:hover": { backgroundColor: "#ffffffb0", borderColor: "#b9cce5" },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: "50%",
          "&:hover": { backgroundColor: "#dbeafe" },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: "rgba(255,255,255,.74)",
          borderRadius: 12,
          "& .MuiOutlinedInput-notchedOutline": { borderColor: "#ccd8e8" },
          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: "#a4b8d0",
          },
          "&.Mui-focused": { boxShadow: "0 0 0 3px #0864d81a" },
        },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: { ...glass, backgroundClip: "padding-box" },
        outlined: { borderColor: "#dce5f0" },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          ...glass,
          backgroundColor: "rgba(250,252,255,.96)",
          borderRadius: 24,
          backdropFilter: "blur(24px) saturate(150%)",
          boxShadow: "0 24px 80px #172b4d35",
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          backgroundColor: "rgba(250,252,255,.97)",
          backdropFilter: "blur(24px) saturate(150%)",
          boxShadow: "0 12px 48px #172b4d24",
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          backgroundColor: "rgba(250,252,255,.96)",
          backdropFilter: "blur(24px) saturate(150%)",
          borderRadius: 16,
          padding: 4,
          boxShadow: "0 12px 38px #172b4d29",
        },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          margin: "2px 4px",
          "&.Mui-selected": { backgroundColor: "#e1edff" },
          "&.Mui-selected:hover": { backgroundColor: "#d3e5ff" },
        },
      },
    },
    MuiTabs: {
      styleOverrides: {
        root: {
          minHeight: 44,
          padding: 5,
          gap: 4,
          backgroundColor: "#e8eff8a0",
          borderRadius: 16,
        },
        indicator: { display: "none" },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          minHeight: 36,
          borderRadius: 999,
          padding: "7px 14px",
          textTransform: "none",
          fontWeight: 650,
          "&.Mui-selected": {
            backgroundColor: "#ffffff",
            boxShadow: "0 2px 8px #23416f14",
            color: colors.primary,
          },
          "&:hover": { backgroundColor: "#ffffff80" },
        },
      },
    },
    MuiChip: {
      styleOverrides: { root: { borderRadius: 999, fontWeight: 620 } },
    },
    MuiAlert: { styleOverrides: { root: { borderRadius: 14 } } },
    MuiTable: {
      defaultProps: { size: "small" },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderBottom: "1px solid #e2e8f0",
          padding: "5px 8px",
          fontSize: "0.75rem",
          lineHeight: 1.4,
          "& .MuiButton-root": {
            minHeight: 28,
            fontSize: "inherit",
            lineHeight: 1.3,
            paddingBlock: 3,
            paddingInline: 6,
          },
          "& .MuiIconButton-root": { padding: 5 },
          "& .MuiChip-root": { height: 20, fontSize: "0.69rem" },
          "& .MuiChip-label": { paddingInline: 6 },
        },
        sizeSmall: { padding: "5px 8px" },
        head: {
          backgroundColor: "#f3f7fd",
          fontWeight: 680,
          color: colors.muted,
          whiteSpace: "nowrap",
          fontSize: "0.72rem",
          paddingBlock: 7,
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: { "&:hover td": { backgroundColor: "#eef5ff" } },
      },
    },
    MuiDataGrid: {
      defaultProps: { columnHeaderHeight: 34, rowHeight: 40 },
      styleOverrides: {
        root: {
          fontSize: "0.75rem",
          "& .MuiDataGrid-columnHeader, & .MuiDataGrid-cell": {
            paddingInline: 8,
          },
          "& .MuiDataGrid-columnHeaderTitle": {
            fontSize: "0.72rem",
            fontWeight: 700,
            color: "#475569",
          },
          "& .MuiDataGrid-cell": {
            display: "flex",
            alignItems: "center",
            fontSize: "0.75rem",
            lineHeight: 1.35,
            paddingBlock: 3,
          },
          "& .MuiChip-root": { height: 20, fontSize: "0.69rem" },
          "& .MuiChip-label": { paddingInline: 6 },
          "& .MuiDataGrid-cell .MuiIconButton-root": { padding: 5 },
        },
      },
    },
    MuiCssBaseline: {
      styleOverrides: {
        body: { margin: 0 },
        a: { color: "inherit" },
        svg: { verticalAlign: "middle" },
        ":focus-visible": {
          outline: "2px solid #0864d8",
          outlineOffset: "2px",
        },
      },
    },
  },
});
