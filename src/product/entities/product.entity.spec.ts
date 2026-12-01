import { getMetadataArgsStorage } from 'typeorm';
import { fromGeoJson, toGeoJson } from '../interfaces/geo.interface';
import { numericTransformer, Product } from './product.entity';

describe('Product entity', () => {
  const columns = getMetadataArgsStorage().columns;
  const relations = getMetadataArgsStorage().relations;

  it('esta registrada como entidad de TypeORM', () => {
    // Arrange
    const table = getMetadataArgsStorage().tables.find(
      (entry) => entry.target === Product,
    );

    // Act / Assert
    expect(table).toBeDefined();
  });

  it('define columnas clave para feed, geolocalizacion y estado', () => {
    // Arrange
    const columnNames = columns
      .filter((column) => column.target === Product)
      .map((column) => column.propertyName);

    // Act / Assert
    expect(columnNames).toEqual(
      expect.arrayContaining([
        'id',
        'sellerId',
        'title',
        'description',
        'photoUrl',
        'price',
        'category',
        'condition',
        'status',
        'location',
        'neighborhoodId',
        'estimatedWeightKg',
        'viewsCount',
      ]),
    );
  });

  it('configura location como geography Point SRID 4326', () => {
    // Arrange
    const location = columns.find(
      (column) =>
        column.target === Product && column.propertyName === 'location',
    );

    // Act / Assert
    expect(location?.options).toMatchObject({
      type: 'geography',
      spatialFeatureType: 'Point',
      srid: 4326,
    });
  });

  it('define relaciones con vendedor y favoritos', () => {
    // Arrange
    const relationNames = relations
      .filter((relation) => relation.target === Product)
      .map((relation) => relation.propertyName);

    // Act / Assert
    expect(relationNames).toEqual(
      expect.arrayContaining(['seller', 'favoritedBy']),
    );
    expect(relationNames).not.toContain('images');
  });

  it('convierte puntos entre API y GeoJSON preservando orden lng/lat', () => {
    // Arrange
    const apiPoint = { lat: 3.45, lng: -76.53 };

    // Act
    const geoJson = toGeoJson(apiPoint);
    const roundTrip = fromGeoJson(geoJson);

    // Assert
    expect(geoJson).toEqual({ type: 'Point', coordinates: [-76.53, 3.45] });
    expect(roundTrip).toEqual(apiPoint);
  });

  it('numericTransformer convierte numeric de Postgres a number', () => {
    expect(numericTransformer.from('1500.50')).toBe(1500.5);
    expect(numericTransformer.from(null)).toBeNull();
    expect(numericTransformer.to(10)).toBe(10);
  });
});
