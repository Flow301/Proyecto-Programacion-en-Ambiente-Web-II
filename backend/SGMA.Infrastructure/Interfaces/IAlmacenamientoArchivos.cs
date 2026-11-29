namespace SGMA.Infrastructure.Interfaces;

// Imágenes públicas en un servicio de almacenamiento en la nube (Cloudinary, Investigación Aplicada tema 5)
public interface IAlmacenamientoArchivos
{
    // Sube la imagen con ese nombre (sin extensión) y devuelve su URL pública; null si el servicio la rechazó o no respondió
    Task<string?> SubirImagenAsync(string nombre, byte[] contenido);

    // Borra la imagen de esa URL si es una foto subida de un vehículo. Ignora las demás, como las fotos de
    // demostración, que se comparten. Nunca lanza excepción: si no puede borrar, solo lo registra en el log.
    Task EliminarAsync(string url);
}
