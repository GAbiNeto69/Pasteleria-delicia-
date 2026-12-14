insert into productos(nombre,descripcion,precio,imagen_url,categoria)
select * from (values
('Chocolate intenso','Bizcocho de cacao y ganache de chocolate',89,'/1578985545062-69928b1d9587.jpg','Tortas'),
('Frutos del bosque','Crema de vainilla y frutos rojos frescos',76,'/1565958011703-44f9829ba187.jpg','Tortas'),
('Tiramisú clásico','Café espresso, mascarpone y cacao',18,'/1571877227200-a0d98ea607e9.jpg','Porciones'),
('Copa de fresas','Crema suave con fresas de temporada',15,'/1488477181946-6428a0291777.jpg','Porciones')
) as t where not exists(select from productos);
