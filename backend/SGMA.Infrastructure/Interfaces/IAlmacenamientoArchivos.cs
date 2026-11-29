namespace SGMA.Infrastructure.Interfaces;

// Imágenes públicas en un servicio de almacenamiento en la nube (Cloudinary, Investigación Aplicada tema 5)
public interface IAlmacenamientoArchivos
{
    // Sube la imagen con ese nombre (sin extensión) y devuelve su URL pública; null si el servicio la rechazó o no respondió
    Task<string?> SubirImagenAsync(string nombre, byte[] contenido);

    // Borra la imagen de esa URL. Ignora las URL que no son de este almacenamiento, como las fotos de demostración
    // (imagenes/demo/...). Nunca lanza excepción: si no puede borrar, solo lo registra en el log.
    Task EliminarAsync(string url);
}
