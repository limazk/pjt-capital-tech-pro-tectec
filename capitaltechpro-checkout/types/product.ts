export interface Product {
  id: string;
  title: string;
  description: string;
  price: number;
  image: string;
  category: "pc-gamer" | "pc-escritorio" | "upgrade" | "periferico" | "carregador";
  stock: number;
  demoOnly: boolean;
}
