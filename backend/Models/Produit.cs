namespace GestionApp.Api.Models;

public class Produit
{
    public Guid Id { get; set; }
    public string Nom { get; set; } = string.Empty;
    public string? PhotoUrl { get; set; }
    public decimal PrixAchat { get; set; }
    public decimal PrixVente { get; set; }
    public int Quantite { get; set; }
    public int SeuilAlerte { get; set; } = 5;
    public Guid BoutiqueId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public Boutique? Boutique { get; set; }
}