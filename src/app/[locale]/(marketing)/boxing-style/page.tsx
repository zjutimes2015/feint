import { gymPage } from '@/components/gym/page-factory';
const route = gymPage('boxing-style');
export const generateMetadata = route.metadata;
export default route.Page;
