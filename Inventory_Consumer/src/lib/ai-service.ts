export interface AnalyzedProduct {
  id: string;
  originalFile: File;
  previewUrl: string;
  name: string;
  department: string;
  category: string;
  subCategory: string;
  price: string;
  sizes: string[];
  status: 'processing' | 'success' | 'error';
}

const SIMULATED_DEPARTMENTS = ["Men's Fashion", "Women's Fashion", "Electronics", "Home & Garden"];
const SIMULATED_CATEGORIES = {
  "Men's Fashion": ["Shirts", "Pants", "Shoes", "Accessories"],
  "Women's Fashion": ["Dresses", "Tops", "Shoes", "Accessories"],
  "Electronics": ["Computers", "Audio", "Smartphones", "Accessories"],
  "Home & Garden": ["Furniture", "Decor", "Kitchen", "Lighting"]
};

// Simulate AI processing delay and output
export async function simulateImageAnalysis(file: File): Promise<Partial<AnalyzedProduct>> {
  return new Promise((resolve) => {
    setTimeout(() => {
      // Simulate random categorization for demo purposes
      const dept = SIMULATED_DEPARTMENTS[Math.floor(Math.random() * SIMULATED_DEPARTMENTS.length)];
      const cats = SIMULATED_CATEGORIES[dept as keyof typeof SIMULATED_CATEGORIES];
      const category = cats[Math.floor(Math.random() * cats.length)];
      
      resolve({
        name: `${category} - ${file.name.split('.')[0]}`,
        department: dept,
        category: category,
        subCategory: "Standard",
        price: (Math.random() * 100 + 10).toFixed(2),
        sizes: ["S", "M", "L"],
        status: 'success'
      });
    }, 1500 + Math.random() * 2000); // Random delay between 1.5s and 3.5s
  });
}
