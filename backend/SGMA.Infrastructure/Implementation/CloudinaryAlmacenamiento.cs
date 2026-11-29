using System.Text.RegularExpressions;
using CloudinaryDotNet;
using CloudinaryDotNet.Actions;
using Microsoft.Extensions.Logging;
using SGMA.Infrastructure.Interfaces;

namespace SGMA.Infrastructure.Implementation;

// Guarda las imágenes en Cloudinary. El SDK no lanza excepciones cuando Cloudinary rechaza una operación:
// devuelve result.Error, así que cada llamada lo revisa.
public class CloudinaryAlmacenamiento : IAlmacenamientoArchivos
{
    private readonly Cloudinary _cloudinary;
    private readonly ILogger<CloudinaryAlmacenamiento> _logger;
    private readonly Regex _urlPropia;

    public CloudinaryAlmacenamiento(Cloudinary cloudinary, ILogger<CloudinaryAlmacenamiento> logger)
    {
        _cloudinary = cloudinary;
        _logger = logger;
        // https://res.cloudinary.com/<cuenta>/image/upload/v1764300000/sgma/activos/PKP-0001/<guid>.jpg
        // El grupo 1 es el public_id (sgma/activos/PKP-0001/<guid>): sin la versión ni la extensión.
        // Solo las de sgma/activos: las fotos de demostración (sgma/demo) las comparten varios vehículos y todas las
        // instalaciones, así que nunca se borran.
        _urlPropia = new Regex(
            $@"^https://res\.cloudinary\.com/{Regex.Escape(cloudinary.Api.Account.Cloud)}/image/upload/(?:v\d+/)?(sgma/activos/.+)\.\w+$");
    }

    public async Task<string?> SubirImagenAsync(string nombre, byte[] contenido)
    {
        using var stream = new MemoryStream(contenido);
        var parametros = new ImageUploadParams
        {
            File = new FileDescription(Path.GetFileName(nombre), stream),
            PublicId = nombre,
            // Las cuentas nuevas usan carpetas dinámicas: las barras del public_id no crean carpetas en la
            // Media Library, así que la carpeta (sgma/activos/PKP-0001) se indica aparte
            AssetFolder = nombre[..Math.Max(nombre.LastIndexOf('/'), 0)],
            Overwrite = false // el nombre lleva un GUID: nunca reemplaza otra imagen
        };

        try
        {
            var resultado = await _cloudinary.UploadAsync(parametros);
            if (resultado.Error is null)
                return resultado.SecureUrl.ToString();

            _logger.LogWarning("Cloudinary rechazó la imagen {Nombre}: {Error}", nombre, resultado.Error.Message);
        }
        catch (HttpRequestException ex)
        {
            _logger.LogWarning(ex, "No se pudo conectar con Cloudinary para subir la imagen {Nombre}", nombre);
        }
        return null;
    }

    public async Task EliminarAsync(string url)
    {
        var coincidencia = _urlPropia.Match(url);
        if (!coincidencia.Success)
            return;

        var publicId = coincidencia.Groups[1].Value;
        try
        {
            var resultado = await _cloudinary.DestroyAsync(new DeletionParams(publicId));
            if (resultado.Error is not null)
                _logger.LogWarning("Cloudinary no borró la imagen {PublicId}: {Error}", publicId, resultado.Error.Message);
        }
        catch (HttpRequestException ex)
        {
            // La imagen queda huérfana en Cloudinary, pero ningún dato del sistema se pierde
            _logger.LogWarning(ex, "No se pudo conectar con Cloudinary para borrar la imagen {PublicId}", publicId);
        }
    }
}
