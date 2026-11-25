// Navigation only; the page, action and database independently authorize.
export function canReviewSaleVoid(profile:{role:string;is_active:boolean},status:string):boolean {
  return profile.is_active===true && ['super_admin','admin'].includes(profile.role) && ['fulfilled','voided'].includes(status);
}
