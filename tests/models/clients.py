from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Integer, ForeignKey
from moderls import db

class Clients(db.Model):
    __tablename__ = "clients"

    client_id: Mapped[int] = mapped_column(primary_key=True)
    client_name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    client_family_name: Mapped[str] = mapped_column(String, nullable=False)
    company_name: Mapped[str] = mapped_column(String, nullable=False)
    client_number: Mapped[int] = mapped_column(Integer)

    # relationship with sells
   boughts: Mapped[list["Sells"]] = relationship("Sells", back_populates="bought")