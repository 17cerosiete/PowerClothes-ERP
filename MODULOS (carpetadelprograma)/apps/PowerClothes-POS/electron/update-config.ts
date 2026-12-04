declare const __POWERCLOTHES_UPDATE_OWNER__: string;
declare const __POWERCLOTHES_UPDATE_REPO__: string;
declare const __POWERCLOTHES_UPDATE_TOKEN__: string;

export const UPDATE_CONFIG = {
  owner: typeof __POWERCLOTHES_UPDATE_OWNER__ === 'string' ? __POWERCLOTHES_UPDATE_OWNER__ : 'carlosgonzalezgarcia',
  repo: typeof __POWERCLOTHES_UPDATE_REPO__ === 'string' ? __POWERCLOTHES_UPDATE_REPO__ : 'PowerClothes-ERP',
  token: typeof __POWERCLOTHES_UPDATE_TOKEN__ === 'string' ? __POWERCLOTHES_UPDATE_TOKEN__ : '',
};
