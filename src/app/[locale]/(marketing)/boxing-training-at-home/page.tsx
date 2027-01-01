import { gymPage } from '@/components/gym/page-factory';
const route = gymPage('boxing-training-at-home');
export const generateMetadata = route.metadata;
export default route.Page;
