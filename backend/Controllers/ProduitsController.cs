using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using GestionApp.Api.Data;
using GestionApp.Api.Models;

namespace GestionApp.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ProduitsController : ControllerBase
{
    private readonly AppDbContext _context;

    public ProduitsController(AppDbContext context)
    {
        _context = context;
    }

    // GET api/produits/ma-boutique
    // Récupère automatiquement le boutiqueId depuis le token JWT
    [HttpGet("ma-boutique")]
    public async Task<ActionResult<IEnumerable<Produit>>> GetMesProduits()
    {
        var boutiqueIdClaim = User.FindFirst("id")?.Value;
        if (boutiqueIdClaim == null || !Guid.TryParse(boutiqueIdClaim, out var boutiqueId))
            return Unauthorized();

        var produits = await _context.Produits
            .Where(p => p.BoutiqueId == boutiqueId)
            .ToListAsync();

        return Ok(produits);
    }

    // GET api/produits (réservé à l'admin plus tard)
    [HttpGet]
    public async Task<ActionResult<IEnumerable<Produit>>> GetProduits()
    {
        var produits = await _context.Produits.ToListAsync();
        return Ok(produits);
    }

    // POST api/produits
    [HttpPost]
    public async Task<ActionResult<Produit>> CreateProduit(Produit produit)
    {
        produit.Id = Guid.NewGuid();
        produit.CreatedAt = DateTime.UtcNow;
        produit.UpdatedAt = DateTime.UtcNow;

        _context.Produits.Add(produit);
        await _context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetProduits), new { id = produit.Id }, produit);
    }

    // PUT api/produits/{id}/vendre
    [HttpPut("{id}/vendre")]
    public async Task<IActionResult> VendreProduit(Guid id, [FromBody] int quantite)
    {
        var produit = await _context.Produits.FindAsync(id);
        if (produit == null) return NotFound();

        if (produit.Quantite < quantite)
            return BadRequest("Stock insuffisant.");

        produit.Quantite -= quantite;
        produit.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        return Ok(produit);
    }
}