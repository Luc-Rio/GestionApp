using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using GestionApp.Api.Data;
using GestionApp.Api.Models;

namespace GestionApp.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class BoutiquesController : ControllerBase
{
    private readonly AppDbContext _context;

    public BoutiquesController(AppDbContext context)
    {
        _context = context;
    }

    // GET api/boutiques
    [HttpGet]
    public async Task<ActionResult<IEnumerable<Boutique>>> GetBoutiques()
    {
        var boutiques = await _context.Boutiques.ToListAsync();
        return Ok(boutiques);
    }

    // POST api/boutiques
    [HttpPost]
    public async Task<ActionResult<Boutique>> CreateBoutique(Boutique boutique)
    {
        boutique.Id = Guid.NewGuid();
        boutique.CreatedAt = DateTime.UtcNow;
        boutique.Actif = true;
        boutique.MotDePasseHash = BCrypt.Net.BCrypt.HashPassword(boutique.MotDePasseHash);

        _context.Boutiques.Add(boutique);
        await _context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetBoutiques), new { id = boutique.Id }, boutique);
    }
}