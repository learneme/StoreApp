export interface Block {
  id: number;
  name: string;
  subblock_count: number;
}

export interface SubBlock {
  id: number;
  name: string;
  block: number;
  block_name: string;
  product_count: number;
}

export interface Product {
  id: number;
  name: string;
  reference: string;
  image: string | null;
  coordinate: number;
  description: string;
  note: string;
  quantity: number;
  price: string;
  subblock: number;
  subblock_name: string;
  block_name: string;
}

export interface ApiPage<T> {
  items: T[];
  count: number;
  next: string | null;
  previous: string | null;
}

export interface ProductPayload {
  name: string;
  reference: string;
  coordinate: number;
  description: string;
  note: string;
  price: string;
  subblock: number;
  image?: File;
}
