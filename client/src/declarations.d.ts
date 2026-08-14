interface Window {
  statsSDK: {
    report: (event: string) => void;
    reportPage: () => void;
  };
}

declare module "*.styl" {
  const classes: { [key: string]: string };
  export default classes;
}

declare module "*.styl?global";
