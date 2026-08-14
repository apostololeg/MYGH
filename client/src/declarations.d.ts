declare module "*.styl" {
  const classes: { [key: string]: string };
  export default classes;
}

declare module "*.styl?global";
