from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Integer, ForeignKey, DateTime,Column
from moderls import db

class Sells(db.Model):
    __tablename__ = "sells"

    sell_id: Mapped[int] = mapped_column(primary_key=True)
    sell_date: Mapped[str] = Column(DateTime(timezone=True), server_default=func.now())
    quantity: Mapped[int] = mapped_column(Integer)



    #forign relation to items
    item_id: Mapped[int | None] = mapped_column(ForeignKey("items.id"))
    item: Mapped["Items"] = relationship("Items", back_populates="sells")

    #forign relation to worker
    worker_id: Mapped[int | None] = mapped_column(ForeignKey("workers.id"))
    worker: Mapped["Workers"] = relationship("Workers", back_populates="sells")

    #forign relation to client
    client_id: Mapped[int | None] = mapped_column(ForeignKey("clients.id"))
    client: Mapped["Clients"] = relationship("Clients", back_populates="sells")

