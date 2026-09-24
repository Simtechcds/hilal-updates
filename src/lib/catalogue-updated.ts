const CATALOGUE_UPDATED_EVENT = "ihilal:catalogue-updated";

export const notifyCatalogueUpdated = () => {
  window.dispatchEvent(new CustomEvent(CATALOGUE_UPDATED_EVENT));
};

export const subscribeCatalogueUpdated = (listener: () => void) => {
  window.addEventListener(CATALOGUE_UPDATED_EVENT, listener);
  return () => window.removeEventListener(CATALOGUE_UPDATED_EVENT, listener);
};
