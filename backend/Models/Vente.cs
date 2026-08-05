namespace GestionApp.Api.Models;

public class Vente
{
    public Guid Id { get; set; }
    public Guid ProduitId { get; set; }
    public Guid BoutiqueId { get; set; }
    public int QuantiteVendue { get; set; }
    public decimal PrixApplique { get; set; }
    public DateTime CreatedAt { get; set; }
}