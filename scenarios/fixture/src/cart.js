const products = [{ id: 1, name: 'Tea', price: 4 }, { id: 2, name: 'Mug', price: 9 }];
const list = document.getElementById('products');
for (const p of products) {
  const li = document.createElement('li');
  li.textContent = `${p.name} - $${p.price}`;
  list.appendChild(li);
}
// TODO R-12: send the order to the order API when the form is submitted.
