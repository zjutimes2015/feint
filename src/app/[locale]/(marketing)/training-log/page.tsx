import { gymPage } from '@/components/gym/page-factory';
const route = gymPage('training-log');
export const generateMetadata = route.metadata;
export default route.Page;
