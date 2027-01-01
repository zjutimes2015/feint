import { gymPage } from '@/components/gym/page-factory';
const route = gymPage('day-4-one-two-combo');
export const generateMetadata = route.metadata;
export default route.Page;
