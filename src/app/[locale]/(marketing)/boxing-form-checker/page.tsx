import { gymPage } from '@/components/gym/page-factory';
const route = gymPage('boxing-form-checker');
export const generateMetadata = route.metadata;
export default route.Page;
